# =============================================================================
# SocraticKid Backend — API Routes: Tutor (AI Router + Multi-Agent Workflow v4)
#
# Kiến trúc AI Router:
#   Orchestrator phân loại → 1 trong 5 Specialized Agent sinh bản nháp
#   → Reviewer chấm confidence_score → PASS (≥0.8) hoặc REJECT (<0.8)
#   → Nếu REJECT: truyền reject_reason cho Agent sửa lại (tối đa MAX_RETRIES vòng)
#   → Nếu vượt ngưỡng: trả fallback an toàn
#
# Mọi bước đều ghi AgentInternalLog vào DB (Admin UI truy vết được).
# =============================================================================

import json
import re
import asyncio
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
import uuid
from datetime import datetime

import google.generativeai as genai

from config import settings
from database import get_db, ConceptMastery, AgentInternalLog, AgentRoleEnum, AgentActionEnum
from auth import get_optional_user
from agents import (
    build_specialized_agent_prompt,
    _format_history,
    OrchestratorAgent,
    LocalReviewerAgent,
)

router = APIRouter(prefix="/api/tutor", tags=["Tutor AI"])

# ─── Hằng số ──────────────────────────────────────────────────────────────────
MAX_RETRIES = 2          # Số vòng lặp tối đa Specialized Agent ↔ Reviewer (giảm từ 3→2 vì Reviewer dùng Python thuần)
PASS_THRESHOLD = 0.8     # Ngưỡng confidence_score để Reviewer PASS (chỉ dùng cho log tương thích)

# ─── Cấu hình Gemini ──────────────────────────────────────────────────────────
genai.configure(api_key=settings.GEMINI_API_KEY)

_model = genai.GenerativeModel(
    model_name=getattr(settings, "GEMINI_MODEL_TUTOR", "gemini-3.7-flash"),
    generation_config=genai.GenerationConfig(
        temperature=0.3,
        top_p=0.9,
        max_output_tokens=4096,
        response_mime_type="application/json",
    ),
)

# ─── Singleton Agents (Python-native, không tốn API call) ─────────────────────
_orchestrator   = OrchestratorAgent()
_local_reviewer = LocalReviewerAgent()

# ─── Pydantic Schemas ─────────────────────────────────────────────────────────

class ConversationMessage(BaseModel):
    role: str   # "student" | "tutor"
    text: str


class AttachmentInput(BaseModel):
    base64: str
    mimeType: str


class TutorRequest(BaseModel):
    session_id: Optional[str] = None           # Dùng để ghi AgentInternalLog
    conversation_history: list[ConversationMessage]
    latest_message: str
    problem_context: Optional[dict] = None
    attachment: Optional[AttachmentInput] = None


# ─── Helpers nội bộ ───────────────────────────────────────────────────────────

def _is_quota_error(error: Exception) -> bool:
    msg = str(error).lower()
    return "429" in msg or "too many requests" in msg or "quota" in msg


def _safe_parse_json(text: str) -> dict:
    """
    Parse JSON an toàn từ LLM response.
    Loại bỏ markdown code block nếu LLM vẫn bọc vào.
    Xử lý invalid LaTeX escape sequences (\\frac, \\sqrt, \\geq...) trước khi parse.
    Raise ValueError nếu hoàn toàn không parse được.
    """
    if not text:
        raise ValueError("LLM trả về chuỗi rỗng")
    cleaned = re.sub(r"^```(?:json)?\s*", "", text.strip(), flags=re.IGNORECASE)
    cleaned = re.sub(r"```\s*$", "", cleaned.strip())
    cleaned = cleaned.strip()

    # Thử parse trực tiếp trước
    try:
        return json.loads(cleaned, strict=False)
    except json.JSONDecodeError:
        pass

    # Nếu thất bại, thử escape các backslash đơn lẻ không hợp lệ trong JSON.
    # LLM viết LaTeX (\frac, \sqrt, \geq) trong JSON mà không double-escape.
    # Chỉ fix các escape không hợp lệ: thay \ đơn bằng \\\\
    # nhưng giữ nguyên các escape hợp lệ: \n, \t, \r, \\\\, \", \/, \b, \f, \u
    VALID_NEXT = set('ntrfb"\\/uU01234567')
    chars = list(cleaned)
    fixed = []
    i = 0
    while i < len(chars):
        c = chars[i]
        if c == "\\" and i + 1 < len(chars):
            next_c = chars[i + 1]
            if next_c in VALID_NEXT:
                fixed.append(c)
            else:
                # Escape không hợp lệ (LaTeX) → double escape
                fixed.append("\\\\")
        else:
            fixed.append(c)
        i += 1

    try:
        return json.loads("".join(fixed), strict=False)
    except json.JSONDecodeError:
        pass

    # Fallback: extract JSON object từ chuỗi
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end != -1 and end > start:
        try:
            return json.loads(cleaned[start:end + 1], strict=False)
        except json.JSONDecodeError:
            pass

    raise ValueError(f"Không thể parse JSON từ LLM response (length={len(text)})")


def _call_llm(prompt: str, attachment: Optional[AttachmentInput] = None) -> dict:
    """
    Gọi Gemini LLM đồng bộ (sync) — được wrap qua asyncio.to_thread bởi caller.
    Tự động retry với backoff thông minh khi gặp lỗi rate limit (429) hoặc timeout (504).
    """
    import time

    parts: list = [prompt]
    if attachment and attachment.base64 and attachment.mimeType:
        parts.append({
            "inline_data": {
                "mime_type": attachment.mimeType,
                "data": attachment.base64,
            }
        })

    last_err: Exception | None = None
    MAX_ATTEMPTS = 3

    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            response = _model.generate_content(
                parts,
                request_options={"timeout": 45},
            )
            return _safe_parse_json(response.text)
        except Exception as err:
            last_err = err
            print(f"[LLM] attempt {attempt}/{MAX_ATTEMPTS} failed: {type(err).__name__}: {err}")

            if attempt < MAX_ATTEMPTS:
                delay = 2.0
                err_str = str(err)
                # Tự động đọc thời gian retry mà Google yêu cầu (ví dụ: 'retry in 1.14s')
                m = re.search(r"retry in (\d+(?:\.\d+)?)s", err_str, re.IGNORECASE)
                if m:
                    delay = max(float(m.group(1)) + 0.5, 1.5)
                elif _is_quota_error(err):
                    delay = 2.5

                print(f"[LLM] Đang tạm dừng {delay:.1f}s trước khi tự động gọi lại...")
                time.sleep(delay)
            else:
                if _is_quota_error(err):
                    raise

    raise last_err  # type: ignore[misc]


def _write_log(
    db: Session,
    *,
    session_id: Optional[str],
    agent_role: str,
    action: str,
    content: str,
    iteration: int = 1,
    confidence_score: Optional[float] = None,
) -> None:
    """
    Ghi một bản ghi AgentInternalLog vào DB.
    No-op nếu session_id là None (guest không đăng nhập).
    Commit ngay sau mỗi ghi để đảm bảo log không mất khi workflow crash.
    """
    if not session_id:
        return
    try:
        log = AgentInternalLog(
            id=str(uuid.uuid4()),
            sessionId=session_id,
            agentRole=agent_role,
            action=action,
            content=content[:4000],       # Giới hạn tránh bản ghi quá dài
            confidenceScore=confidence_score,
            iteration=iteration,
            createdAt=datetime.utcnow(),
        )
        db.add(log)
        db.commit()
    except Exception as e:
        print(f"[AgentLog] write failed (non-critical): {e}")
        db.rollback()


def _get_mastery_context(db: Session, user_id: str) -> str:
    """Lấy lịch sử nắm vững khái niệm chưa thành thạo của học sinh làm context."""
    try:
        masteries = (
            db.query(ConceptMastery)
            .filter(
                ConceptMastery.userId == user_id,
                ConceptMastery.masteryScore < 0.8,
            )
            .order_by(ConceptMastery.lastReviewed.asc())
            .limit(5)
            .all()
        )
        if not masteries:
            return ""
        return "\n".join([
            f"- {m.conceptLabel}: {round(m.masteryScore * 100)}% (sai {m.wrongCount} lần)"
            for m in masteries
        ])
    except Exception:
        return ""


def _upsert_mastery(db: Session, user_id: str, parsed: dict) -> None:
    """Cập nhật ConceptMastery sau mỗi tương tác. Fire-and-forget, không block."""
    concept_key   = parsed.get("concept_key")
    concept_label = parsed.get("concept_label")
    subject       = parsed.get("subject")
    ai_status     = parsed.get("status", "")

    if not concept_key or not concept_label or not subject:
        return

    is_correct = ai_status == "correct"
    is_wrong   = ai_status in ["wrong_first_attempt", "reflection_required", "reflection_weak", "hint"]
    if not is_correct and not is_wrong:
        return

    try:
        existing = db.query(ConceptMastery).filter(
            ConceptMastery.userId == user_id,
            ConceptMastery.conceptKey == concept_key,
        ).first()

        if existing:
            existing.lastReviewed = datetime.utcnow()
            existing.updatedAt    = datetime.utcnow()
            if is_correct:
                existing.correctCount += 1
                existing.masteryScore  = min(1.0, existing.masteryScore + 0.15)
            else:
                existing.wrongCount   += 1
                existing.masteryScore  = max(0.0, existing.masteryScore - 0.05)
        else:
            db.add(ConceptMastery(
                id=str(uuid.uuid4()),
                userId=user_id,
                conceptKey=concept_key,
                conceptLabel=concept_label,
                subject=subject,
                masteryScore=0.6 if is_correct else 0.1,
                correctCount=1 if is_correct else 0,
                wrongCount=1 if is_wrong else 0,
                lastReviewed=datetime.utcnow(),
                createdAt=datetime.utcnow(),
                updatedAt=datetime.utcnow(),
            ))
        db.commit()
    except Exception as e:
        print(f"[Mastery] upsert error: {e}")
        db.rollback()


# ─── AI Router Workflow (sync — chạy trong asyncio thread pool) ───────────────

def _run_ai_router_workflow(
    *,
    session_id: Optional[str],
    history: list[dict],
    user_message: str,
    mastery_context: str,
    problem_context: Optional[dict],
    attachment: Optional[AttachmentInput],
    db: Session,
) -> dict:
    """
    Điều phối toàn bộ AI Router Workflow. Chạy đồng bộ (sync).
    Được gọi qua asyncio.to_thread() từ endpoint async để không block event loop.

    Luồng thực thi:
      BƯỚC 1 — Orchestrator phân loại tin nhắn, chọn 1 trong 5 Specialized Agent
      BƯỚC 2 — While loop (tối đa MAX_RETRIES = 3 vòng):
        ↳ BƯỚC 2a — Specialized Agent sinh bản nháp (draft_response)
        ↳ BƯỚC 2b — Reviewer chấm confidence_score
            → PASS (≥ PASS_THRESHOLD): ghi log, break, trả về draft_response
            → REJECT (< PASS_THRESHOLD): ghi log + reject_reason, iteration += 1
      BƯỚC 3 — Fallback an toàn nếu vượt ngưỡng MAX_RETRIES
    """

    history_text = _format_history(history)

    # ════════════════════════════════════════════════════════════════════════════
    # BƯỚC 1: ORCHESTRATOR — phân loại và giao task (Fast-Path Python ~2ms, Slow-Path LLM nếu cần)
    # ════════════════════════════════════════════════════════════════════════════
    orch_result = _orchestrator.route_sync(
        latest_message=user_message,
        history_text=history_text,
        problem_context=problem_context,
        llm_caller=_call_llm,   # Truyền vào để Slow-Path dùng lại _model đã cấu hình
    )

    selected_agent   = orch_result.get("selected_agent", "SCAFFOLDING")
    task_description = orch_result.get("task_description", f"Hỗ trợ học sinh: {user_message}")
    is_fallback      = orch_result.get("is_fallback", False)

    # Validate selected_agent — fallback về SCAFFOLDING nếu giá trị không hợp lệ
    valid_agents = {"KNOWLEDGE_TRACING", "MISCONCEPTION", "SCAFFOLDING", "SAFETY"}
    if selected_agent not in valid_agents:
        print(f"[Orchestrator] Invalid agent '{selected_agent}', defaulting to SCAFFOLDING")
        selected_agent = "SCAFFOLDING"

    # Lưu log: Orchestrator ASSIGN
    _write_log(
        db,
        session_id=session_id,
        agent_role=AgentRoleEnum.ORCHESTRATOR,
        action=AgentActionEnum.ASSIGN,
        content=json.dumps({
            "selected_agent": selected_agent,
            "task_description": task_description,
            "routing_mode": "slow-path" if is_fallback else "fast-path",
            "scratchpad": orch_result.get("routing_scratchpad", ""),
        }, ensure_ascii=False),
        iteration=0,
    )

    print(f"[Orchestrator] {'🔄 Slow-Path' if is_fallback else '⚡ Fast-Path'} → {selected_agent}: {task_description[:80]}...")


    # ════════════════════════════════════════════════════════════════════════════
    # BƯỚC 2: VÒNG LẶP Specialized Agent ↔ Reviewer (Throttling MAX_RETRIES)
    # ════════════════════════════════════════════════════════════════════════════
    iteration    = 1
    reject_reason: Optional[str] = None   # Lý do Reviewer từ chối, truyền cho vòng sau
    final_draft: Optional[str]   = None   # Bản nháp cuối đã được PASS
    knowledge_level_estimate: Optional[str] = None

    while iteration <= MAX_RETRIES:

        # ── BƯỚC 2a: Specialized Agent sinh bản nháp ────────────────────────
        agent_prompt = build_specialized_agent_prompt(
            agent_role=selected_agent,
            task_description=task_description,
            history=history,
            latest_message=user_message,
            reject_reason=reject_reason,
            problem_context=problem_context,
        )
        try:
            agent_result = _call_llm(
                agent_prompt,
                attachment if iteration == 1 else None,   # Chỉ truyền attachment ở vòng đầu
            )
        except Exception as e:
            print(f"[{selected_agent}] iter={iteration} LLM error: {e}")
            if _is_quota_error(e):
                raise e
            break  # Thoát vòng lặp, sẽ rơi vào fallback

        draft_response = agent_result.get("draft_response", "")
        internal_scratchpad = agent_result.get("internal_scratchpad", "")
        knowledge_level_estimate = agent_result.get("knowledge_level_estimate")

        # Log scratchpad để debug (không bao giờ gửi cho học sinh)
        if internal_scratchpad:
            print(f"[{selected_agent}] iter={iteration} SCRATCHPAD: {internal_scratchpad[:120]}...")


        # Lưu log: Specialized Agent SUBMIT
        _write_log(
            db,
            session_id=session_id,
            agent_role=selected_agent,
            action=AgentActionEnum.SUBMIT,
            content=draft_response[:2000],
            iteration=iteration,
        )

        print(f"[{selected_agent}] iter={iteration} SUBMIT: {draft_response[:60]}...")

        # ── BƯỚC 2b: Reviewer kiểm duyệt bản nháp (LocalReviewerAgent — Python thuần, ~1ms) ──
        expected_answer = ""
        if problem_context:
            expected_answer = str(
                problem_context.get("correctSolution")
                or problem_context.get("correct_solution")
                or ""
            )

        review_result    = _local_reviewer.review(
            student_question=user_message,
            expected_answer=expected_answer,
            scaffolding_response=draft_response,
        )
        is_approved      = review_result.get("is_approved", True)
        reviewer_reason  = review_result.get("feedback", "")
        reasoning_log    = review_result.get("reasoning", "")

        # Map is_approved → confidence_score để tương thích với log schema cũ
        confidence_score = 0.9 if is_approved else 0.5
        decision         = "PASS" if is_approved else "REJECT"

        if decision == "PASS":
            # ── PASS: ghi log, break, lưu kết quả ────────────────────────────
            _write_log(
                db,
                session_id=session_id,
                agent_role=AgentRoleEnum.REVIEWER,
                action=AgentActionEnum.PASS,
                content=f"PASS tại vòng {iteration} | LocalReviewer | reasoning: {reasoning_log[:200]}",
                iteration=iteration,
                confidence_score=confidence_score,
            )
            print(f"[Reviewer ⚡] PASS iter={iteration} | {reasoning_log[:80]}")
            final_draft = draft_response
            break

        else:
            # ── REJECT: ghi log, cập nhật reject_reason, tiếp tục vòng lặp ──
            _write_log(
                db,
                session_id=session_id,
                agent_role=AgentRoleEnum.REVIEWER,
                action=AgentActionEnum.REJECT,
                content=f"REJECT tại vòng {iteration} | feedback: {reviewer_reason} | reasoning: {reasoning_log[:200]}",
                iteration=iteration,
                confidence_score=confidence_score,
            )
            print(
                f"[Reviewer ⚡] REJECT iter={iteration} | feedback: {reviewer_reason[:80]}"
            )
            reject_reason = reviewer_reason or "Bản nháp vi phạm nguyên tắc sư phạm. Hãy viết lại."
            iteration += 1


    # ════════════════════════════════════════════════════════════════════════════
    # BƯỚC 3: FALLBACK — khi đã hết MAX_RETRIES mà chưa có bản nháp được PASS
    # ════════════════════════════════════════════════════════════════════════════
    if final_draft is None:
        print(f"[Workflow] MAX_RETRIES={MAX_RETRIES} reached — safe fallback triggered")
        _write_log(
            db,
            session_id=session_id,
            agent_role=AgentRoleEnum.ORCHESTRATOR,
            action=AgentActionEnum.ASSIGN,
            content=f"FALLBACK sau {MAX_RETRIES} vòng REJECT liên tiếp. Agent: {selected_agent}",
            iteration=MAX_RETRIES,
        )
        return {
            "status":          "chat",
            "message":         "Thầy đang xem xét câu trả lời này kỹ hơn, em chờ thầy chút nhé! 🤔",
            "knowledge_level": None,
            "concept_key":     None,
            "concept_label":   None,
            "subject":         None,
        }

    # Trả về kết quả cuối từ Specialized Agent đã được PASS
    return {
        "status":          _map_agent_to_status(selected_agent),
        "message":         final_draft,
        "knowledge_level": _normalize_knowledge_level(knowledge_level_estimate),
        "concept_key":     None,
        "concept_label":   None,
        "subject":         None,
    }


def _map_agent_to_status(agent_role: str) -> str:
    """Map tên Specialized Agent sang AgentStatus string cho Frontend."""
    return {
        "KNOWLEDGE_TRACING": "chat",
        "MISCONCEPTION":     "wrong_first_attempt",
        "SCAFFOLDING":       "hint",
        "SAFETY":            "off_topic",
    }.get(agent_role, "chat")


def _normalize_knowledge_level(raw: Optional[str]) -> Optional[str]:
    """Chuẩn hóa knowledge_level_estimate từ Agent về giá trị hợp lệ."""
    if not raw:
        return None
    mapping = {
        "BEGINNER":     "beginner",
        "INTERMEDIATE": "intermediate",
        "ADVANCED":     "advanced",
        "beginner":     "beginner",
        "intermediate": "intermediate",
        "advanced":     "advanced",
    }
    return mapping.get(raw.strip())


# ─── POST /api/tutor ──────────────────────────────────────────────────────────

@router.post("")
async def call_tutor(
    body: TutorRequest,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """
    Endpoint chính nhận tin nhắn học sinh → AI Router Workflow → trả phản hồi.

    - Guest (chưa đăng nhập): vẫn hoạt động, AgentInternalLog không được ghi.
    - User đã đăng nhập: lưu đầy đủ AgentInternalLog + cập nhật ConceptMastery.
    - Toàn bộ LLM calls chạy trong asyncio.to_thread → không block FastAPI event loop.
    """
    user_id    = current_user["id"] if current_user else None
    session_id = body.session_id

    mastery_context = _get_mastery_context(db, user_id) if user_id else ""
    history = [m.model_dump() for m in body.conversation_history]
    problem_context = body.problem_context  # Optional[dict] — đề bài + correctSolution

    try:
        # Chạy toàn bộ AI Router Workflow trong thread pool
        # timeout=120s: 3 vòng × (35s Specialized Agent + 35s Reviewer) = ~210s tối đa,
        # nhưng trên thực tế LLM thường trả về trong 10–20s nên 120s là đủ an toàn.
        final_result = await asyncio.wait_for(
            asyncio.to_thread(
                _run_ai_router_workflow,
                session_id=session_id,
                history=history,
                user_message=body.latest_message,
                mastery_context=mastery_context,
                problem_context=problem_context,
                attachment=body.attachment,
                db=db,
            ),
            timeout=120.0,
        )

        # Cập nhật ConceptMastery dựa trên kết quả cuối (fire-and-forget)
        if user_id:
            _upsert_mastery(db, user_id, final_result)

        return {
            "status":          final_result.get("status", "chat"),
            "message":         final_result.get("message", ""),
            "knowledge_level": final_result.get("knowledge_level"),
        }

    except asyncio.TimeoutError:
        raise HTTPException(
            status_code=504,
            detail="⏳ Thầy đang suy nghĩ hơi lâu, em thử lại nhé! (AI Workflow timeout 120s)",
        )
    except HTTPException:
        raise
    except Exception as err:
        print(f"[call_tutor] UNHANDLED: {type(err).__name__}: {err}")
        if _is_quota_error(err):
            raise HTTPException(
                status_code=429,
                detail="⚠️ Hệ thống đang tạm thời bận. Em thử lại sau 10–15 giây nhé!",
            )
        raise HTTPException(
            status_code=500,
            detail=f"Đã xảy ra lỗi nội bộ: {type(err).__name__}",
        )
