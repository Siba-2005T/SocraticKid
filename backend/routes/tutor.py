# =============================================================================
# SocraticKid Backend — API Routes: Tutor (AI Multi-Agent)
# POST /api/tutor → Gọi Gemini AI và trả về phản hồi từ 5 agent
# Dịch hoàn toàn từ app/api/tutor/route.ts
# =============================================================================

import json
import re
import asyncio
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
import uuid
from datetime import datetime

import google.generativeai as genai

from config import settings
from database import get_db, ConceptMastery, KnowledgeLevelEnum
from auth import get_optional_user
from agent_prompts import build_multi_agent_prompt

router = APIRouter(prefix="/api/tutor", tags=["Tutor AI"])

# ─── Cấu hình Gemini ──────────────────────────────────────────────────────────
genai.configure(api_key=settings.GEMINI_API_KEY)
model = genai.GenerativeModel(
    model_name="gemini-flash-lite-latest",
    generation_config=genai.GenerationConfig(
        temperature=0.4,
        top_p=0.9,
        max_output_tokens=1024,
        response_mime_type="application/json",
    ),
)


# ─── Pydantic Schemas ─────────────────────────────────────────────────────────
class ConversationMessage(BaseModel):
    role: str   # "student" | "tutor"
    text: str


class AttachmentInput(BaseModel):
    base64: str
    mimeType: str


class TutorRequest(BaseModel):
    conversation_history: list[ConversationMessage]
    latest_message: str
    problem_context: Optional[dict] = None
    attachment: Optional[AttachmentInput] = None


# ─── Helpers ─────────────────────────────────────────────────────────────────
def is_quota_error(error: Exception) -> bool:
    msg = str(error).lower()
    return "429" in msg or "too many requests" in msg or "quota" in msg


def clean_json_response(text: str) -> dict:
    """Làm sạch response từ Gemini và parse thành dict."""
    cleaned = re.sub(r"^```json\s*", "", text, flags=re.IGNORECASE)
    cleaned = re.sub(r"^```\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"```\s*$", "", cleaned, flags=re.IGNORECASE)
    return json.loads(cleaned.strip())


def get_mastery_context(db: Session, user_id: str) -> str:
    """Lấy lịch sử kiến thức của học sinh để làm context cho AI."""
    try:
        masteries = (
            db.query(ConceptMastery)
            .filter(
                ConceptMastery.userId == user_id,
                ConceptMastery.masteryScore < 0.8,  # Chỉ lấy khái niệm chưa thành thạo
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
        return ""  # Không block request nếu DB lỗi


def upsert_mastery(db: Session, user_id: str, parsed: dict) -> None:
    """Cập nhật ConceptMastery sau mỗi tương tác (fire-and-forget)."""
    concept_key = parsed.get("concept_key")
    concept_label = parsed.get("concept_label")
    subject = parsed.get("subject")
    ai_status = parsed.get("status", "")

    if not concept_key or not concept_label or not subject:
        return

    is_correct = ai_status == "correct"
    is_wrong = ai_status in ["wrong_first_attempt", "reflection_required", "reflection_weak", "hint"]
    if not is_correct and not is_wrong:
        return

    try:
        existing = db.query(ConceptMastery).filter(
            ConceptMastery.userId == user_id,
            ConceptMastery.conceptKey == concept_key,
        ).first()

        if existing:
            existing.lastReviewed = datetime.utcnow()
            existing.updatedAt = datetime.utcnow()
            if is_correct:
                existing.correctCount += 1
                existing.masteryScore = min(1.0, existing.masteryScore + 0.15)
            else:
                existing.wrongCount += 1
                existing.masteryScore = max(0.0, existing.masteryScore - 0.05)
        else:
            new_mastery = ConceptMastery(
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
            )
            db.add(new_mastery)

        db.commit()
    except Exception as e:
        print(f"[ConceptMastery upsert error]: {e}")
        db.rollback()


# ─── POST Handler ─────────────────────────────────────────────────────────────
@router.post("")
def call_tutor(
    body: TutorRequest,
    db: Session = Depends(get_db),
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """
    Endpoint chính: nhận tin nhắn học sinh → gọi Gemini AI (5 agent) → trả phản hồi.
    current_user là optional: học sinh chưa đăng nhập vẫn có thể dùng (không lưu mastery).
    """
    user_id = current_user["id"] if current_user else None

    # Lấy mastery context (chỉ khi đã đăng nhập)
    mastery_context = get_mastery_context(db, user_id) if user_id else ""

    # Build prompt
    history = [m.model_dump() for m in body.conversation_history]
    prompt = build_multi_agent_prompt(history, body.latest_message, mastery_context)

    # Xây dựng parts (text + hình ảnh đính kèm nếu có)
    parts = [prompt]
    if body.attachment and body.attachment.base64 and body.attachment.mimeType:
        parts.append({
            "inline_data": {
                "mime_type": body.attachment.mimeType,
                "data": body.attachment.base64,
            }
        })

    # Gọi Gemini (thử 2 lần nếu lỗi không phải quota)
    last_error = None
    for attempt in range(1, 3):
        try:
            response = model.generate_content(parts)
            parsed = clean_json_response(response.text)

            # Cập nhật ConceptMastery (fire-and-forget)
            if user_id:
                upsert_mastery(db, user_id, parsed)

            # Chỉ trả về các field cần thiết cho Frontend
            return {
                "status": parsed.get("status", "chat"),
                "message": parsed.get("message", ""),
                "knowledge_level": parsed.get("knowledge_level"),
            }
        except Exception as err:
            last_error = err
            if is_quota_error(err):
                raise HTTPException(
                    status_code=429,
                    detail="⚠️ Hệ thống đang tạm thời bận. Em thử lại sau 10–15 giây nhé!",
                )
            if attempt < 2:
                import time
                time.sleep(1.5)  # Chờ 1.5 giây trước khi thử lại

    raise HTTPException(
        status_code=500,
        detail=f"Đã xảy ra lỗi: {str(last_error)}",
    )
