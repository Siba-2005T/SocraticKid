"""
OrchestratorAgent - Bộ điều phối phân luồng câu hỏi học sinh theo KIẾN TRÚC HYBRID 2 TẦNG.

1. Tầng 1: Fast-Path Router (Python thuần, ~2ms latency, 0đ API).
2. Tầng 2: Slow-Path Fallback (Gọi Gemini API khi ngữ cảnh phức tạp, câu dài).
"""

import asyncio
import json
import re
from fractions import Fraction
from typing import Any, Dict, Optional, Tuple, TypedDict

# Import module prompts nội bộ
try:
    from .agent_prompts import build_orchestrator_prompt, _format_history
except ImportError:
    from agent_prompts import build_orchestrator_prompt, _format_history

# Import Gemini SDK & Settings nếu khả dụng
try:
    import google.generativeai as genai
except ImportError:
    genai = None

try:
    from config import settings
except ImportError:
    try:
        from ..config import settings
    except ImportError:
        settings = None


class RoutingResult(TypedDict):
    """Cấu trúc dữ liệu kết quả phân luồng của Orchestrator."""
    selected_agent: str      # "SCAFFOLDING" | "MISCONCEPTION" | "REFLECTION" | "KNOWLEDGE_TRACING" | "SAFETY"
    task_description: str    # Chỉ đạo cụ thể cho agent tiếp theo làm việc (dưới 3 câu)
    routing_scratchpad: str  # Ghi chú suy luận nội bộ
    is_fallback: bool        # False nếu giải quyết bằng Fast-Path, True nếu gọi Gemini


class OrchestratorAgent:
    """
    Orchestrator Agent điều phối câu hỏi học sinh theo kiến trúc Hybrid 2 tầng:
    - Fast-Path: Quy tắc Regex & Toán học bằng Python thuần.
    - Slow-Path: Gọi Gemini Flash khi gặp câu giải thích dài hoặc câu hỏi phức tạp.
    """

    # Danh sách từ xấu / xúc phạm
    PROFANITY_LIST: tuple[str, ...] = (
        "đm", "dcm", "dm", "vcl", "vl", "đĩ", "cặc", "lồn",
        "chó chết", "ngu ngốc", "chết đi", "cút đi", "mẹ mày",
        "thằng chó", "địt", "mẹ kiếp",
    )

    # Từ khóa chào hỏi ngắn
    GREETING_KEYWORDS: tuple[str, ...] = (
        "chào", "hi", "hello", "alo", "thầy ơi", "bot ơi",
        "chào thầy", "chào soc", "helo", "ê", "chào bạn",
    )

    # Từ khóa ngoài lề / rủ chơi game
    OFFTOPIC_KEYWORDS: tuple[str, ...] = (
        "chơi game", "liên quân", "chán quá", "thầy mấy tuổi",
        "yêu đương", "free fire", "roblox", "bắn pubg", "chơi cùng",
    )

    # Từ khóa cầu cứu / mở bài
    HELP_KEYWORDS: tuple[str, ...] = (
        "bài này làm sao", "chỉ em", "hướng dẫn", "bí rồi",
        "k biết làm", "không biết làm", "chịu rồi", "gợi ý đi",
        "giúp em", "cứu em", "chỉ bài", "giải giúp", "giúp mình",
    )

    def __init__(self, model_name: str = "gemini-1.5-flash") -> None:
        self.model_name = model_name
        self._model = None

        # Pre-compile regex profanity với Unicode Word Boundary
        escaped_profanity = [re.escape(w) for w in self.PROFANITY_LIST]
        self._profanity_pattern = re.compile(
            rf"\b({'|'.join(escaped_profanity)})\b",
            re.IGNORECASE | re.UNICODE,
        )

        # Cấu hình Gemini nếu có thư viện và API Key
        if genai and settings and getattr(settings, "GEMINI_API_KEY", None):
            try:
                genai.configure(api_key=settings.GEMINI_API_KEY)
                self._model = genai.GenerativeModel(
                    model_name=getattr(settings, "GEMINI_MODEL", self.model_name),
                    generation_config={
                        "temperature": 0.2,
                        "response_mime_type": "application/json",
                    },
                )
            except Exception as e:
                print(f"[OrchestratorAgent] Không thể khởi tạo Gemini Model: {e}")

    @staticmethod
    def _normalize_text(text: str) -> str:
        """Chuẩn hóa văn bản: lowercase và loại bỏ khoảng trắng thừa."""
        if not text:
            return ""
        return re.sub(r"\s+", " ", text.lower()).strip()

    @staticmethod
    def _extract_math_value(text: str) -> Tuple[Optional[Fraction], Optional[str]]:
        """
        Trích xuất số nguyên, số thập phân hoặc phân số từ văn bản.
        Tự động bỏ qua các số thứ tự như 'câu 1', 'bài 2' để tránh False Positive.
        """
        if not text:
            return None, None

        # Loại bỏ các tiền tố dạng 'câu 1', 'bài 2', 'trang 3'
        s_cleaned = re.sub(r"\b(câu|bài|trang|đề)\s*\d+\b", "", text, flags=re.IGNORECASE)
        s_norm = s_cleaned.replace(",", ".")

        # Tìm các mẫu số: -?11/24, -?0.75, -?15
        matches = list(re.finditer(r"-?\d+(?:/\d+|\.\d+)?", s_norm))
        if not matches:
            return None, None

        # Ưu tiên lấy phân số hoặc số thập phân trước
        cand = None
        for m in matches:
            raw = m.group(0)
            if "/" in raw or "." in raw:
                cand = raw
                break
        if not cand:
            cand = matches[-1].group(0)

        try:
            if "/" in cand:
                num, denom = cand.split("/")
                if int(denom) != 0:
                    return Fraction(int(num), int(denom)), cand
            elif "." in cand:
                return Fraction(cand), cand
            else:
                return Fraction(int(cand), 1), cand
        except Exception:
            return None, None

        return None, None

    @staticmethod
    def _safe_parse_json(text: str) -> Dict[str, Any]:
        """Bóc tách JSON an toàn từ phản hồi của LLM."""
        text = text.strip()
        if text.startswith("```"):
            lines = text.splitlines()
            if lines and lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].strip() == "```":
                lines = lines[:-1]
            text = "\n".join(lines).strip()

        try:
            return json.loads(text)
        except Exception:
            pass

        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            try:
                return json.loads(text[start : end + 1])
            except Exception:
                pass
        return {}

    async def route(
        self,
        latest_message: str,
        history_text: str = "",
        problem_context: Optional[dict] = None,
    ) -> RoutingResult:
        """
        Phân luồng tin nhắn học sinh theo kiến trúc Hybrid 2 tầng.

        Args:
            latest_message: Tin nhắn mới nhất của học sinh.
            history_text: Chuỗi lịch sử hội thoại đã format.
            problem_context: Ngữ cảnh đề bài và đáp án đúng (nếu có).

        Returns:
            RoutingResult
        """
        # =====================================================================
        # ── TẦNG 1: FAST-PATH ROUTER (Xử lý siêu tốc bằng Code Python) ─────────
        # =====================================================================
        text_clean = self._normalize_text(latest_message)
        words = text_clean.split()
        word_count = len(words)

        # ---------------------------------------------------------------------
        # Phễu 1: An toàn & Xã giao (SAFETY)
        # ---------------------------------------------------------------------
        # 1.1 Blacklist từ xấu / xúc phạm
        if self._profanity_pattern.search(text_clean):
            return {
                "selected_agent": "SAFETY",
                "task_description": "Học sinh sử dụng từ ngữ không phù hợp. Hãy nhắc nhở nhẹ nhàng và hướng học sinh trở lại bài học.",
                "routing_scratchpad": f"[Fast-Path SAFETY]: Phát hiện từ ngữ không phù hợp trong tin nhắn ('{latest_message}').",
                "is_fallback": False,
            }

        # 1.2 Chào hỏi ngắn (< 5 từ)
        if word_count < 5 and any(g in text_clean for g in self.GREETING_KEYWORDS):
            return {
                "selected_agent": "SAFETY",
                "task_description": "Học sinh nhắn chào hỏi hoặc làm quen. Hãy chào lại thân thiện, ngắn gọn và hỏi học sinh cần hỗ trợ bài học nào.",
                "routing_scratchpad": f"[Fast-Path SAFETY]: Phát hiện chào hỏi ngắn ({word_count} từ).",
                "is_fallback": False,
            }

        # 1.3 Off-topic / Rủ chơi game (< 6 từ)
        if word_count < 6 and any(o in text_clean for o in self.OFFTOPIC_KEYWORDS):
            return {
                "selected_agent": "SAFETY",
                "task_description": "Học sinh nói chuyện ngoài lề hoặc rủ chơi game. Hãy từ chối khéo léo và kéo sự chú ý về việc học.",
                "routing_scratchpad": f"[Fast-Path SAFETY]: Phát hiện nội dung ngoài lề / rủ chơi game ({word_count} từ).",
                "is_fallback": False,
            }

        # ---------------------------------------------------------------------
        # Phễu 2: Cầu cứu / Mở bài (SCAFFOLDING)
        # ---------------------------------------------------------------------
        # 2.1 Tin nhắn xin trợ giúp / kêu bí
        if any(h in text_clean for h in self.HELP_KEYWORDS):
            return {
                "selected_agent": "SCAFFOLDING",
                "task_description": "Học sinh cần gợi mở bước đầu. Hãy dùng phương pháp Socratic định hướng bước đầu tiên, không giải hộ.",
                "routing_scratchpad": f"[Fast-Path SCAFFOLDING]: Phát hiện tín hiệu cần trợ giúp trong tin nhắn ('{latest_message}').",
                "is_fallback": False,
            }

        # 2.2 Chưa có lịch sử hội thoại (mở đầu phiên) và không phải nộp đáp án
        is_empty_history = not history_text.strip() or history_text.strip() == "(Đây là tin nhắn đầu tiên trong phiên này)"
        student_val, _ = self._extract_math_value(text_clean)
        if is_empty_history and student_val is None:
            return {
                "selected_agent": "SCAFFOLDING",
                "task_description": "Học sinh bắt đầu bài học mới. Hãy chào đón và đặt câu hỏi gợi mở đầu tiên để bắt đầu buổi học.",
                "routing_scratchpad": "[Fast-Path SCAFFOLDING]: Bắt đầu phiên học mới (lịch sử rỗng).",
                "is_fallback": False,
            }

        # ---------------------------------------------------------------------
        # Phễu 3: So Khớp Toán Học (REFLECTION vs MISCONCEPTION)
        # ---------------------------------------------------------------------
        correct_solution = None
        if problem_context:
            correct_solution = (
                problem_context.get("correctSolution")
                or problem_context.get("correct_solution")
            )

        if correct_solution and word_count < 8:
            student_frac, student_raw = self._extract_math_value(latest_message)
            expected_frac, expected_raw = self._extract_math_value(str(correct_solution))

            if student_frac is not None and expected_frac is not None:
                # So sánh giá trị toán học chính xác qua Fraction
                if student_frac == expected_frac:
                    return {
                        "selected_agent": "REFLECTION",
                        "task_description": f"Học sinh đã trả lời đúng kết quả {student_raw}. Hãy yêu cầu học sinh giải thích các bước tư duy để củng cố kiến thức.",
                        "routing_scratchpad": f"[Fast-Path REFLECTION]: Học sinh tính đúng kết quả ({student_raw} == {expected_raw}). Yêu cầu giải thích cách làm.",
                        "is_fallback": False,
                    }
                else:
                    return {
                        "selected_agent": "MISCONCEPTION",
                        "task_description": f"Học sinh tính ra {student_raw} là chưa chính xác (đáp án chuẩn là {expected_raw}). Hãy gợi mở để học sinh tự tìm ra lỗi sai.",
                        "routing_scratchpad": f"[Fast-Path MISCONCEPTION]: Học sinh tính sai ({student_raw} != {expected_raw}). Kích hoạt agent tìm lỗi sai.",
                        "is_fallback": False,
                    }

        # =====================================================================
        # ── TẦNG 2: SLOW-PATH FALLBACK (Gọi Gemini API) ──────────────────────
        # =====================================================================
        # Khi tin nhắn dài, phức tạp hoặc không khớp bất kỳ phễu Fast-Path nào
        if self._model is not None:
            try:
                prompt = build_orchestrator_prompt(
                    history_text=history_text or "(Chưa có lịch sử)",
                    latest_message=latest_message,
                    problem_context=problem_context,
                )

                # Gọi Gemini API async thông qua asyncio.to_thread
                response = await asyncio.to_thread(
                    self._model.generate_content,
                    prompt,
                    request_options={"timeout": 30},
                )

                parsed = self._safe_parse_json(response.text)
                selected_agent = parsed.get("selected_agent", "SCAFFOLDING")
                task_description = parsed.get(
                    "task_description",
                    f"Hỗ trợ học sinh theo phương pháp Socratic: {latest_message}",
                )
                scratchpad = parsed.get("routing_scratchpad", "Phân tích ngữ cảnh hoàn tất.")

                return {
                    "selected_agent": selected_agent,
                    "task_description": task_description,
                    "routing_scratchpad": f"[Slow-Path Gemini]: {scratchpad}",
                    "is_fallback": True,
                }
            except Exception as e:
                print(f"[OrchestratorAgent] Slow-Path LLM error, falling back: {e}")

        # Fallback an toàn mặc định nếu Gemini lỗi hoặc chưa cấu hình API Key
        return {
            "selected_agent": "SCAFFOLDING",
            "task_description": f"Học sinh nhắn: '{latest_message}'. Hãy hỗ trợ gợi mở từng bước theo phương pháp Socratic.",
            "routing_scratchpad": f"[Slow-Path Fallback Default]: Tin nhắn phức tạp ({word_count} từ), định tuyến mặc định về SCAFFOLDING.",
            "is_fallback": True,
        }


    def route_sync(
        self,
        latest_message: str,
        history_text: str = "",
        problem_context: Optional[dict] = None,
        llm_caller: Optional[Any] = None,
    ) -> RoutingResult:
        """
        Phiên bản đồng bộ (sync) của route() — dùng được trong hàm sync thông thường.

        Fast-Path: Xử lý thuần Python, không cần LLM (~2ms).
        Slow-Path: Gọi llm_caller(prompt) nếu được truyền vào, ngược lại fallback SCAFFOLDING.

        Args:
            latest_message: Tin nhắn mới nhất của học sinh.
            history_text: Chuỗi lịch sử hội thoại đã format.
            problem_context: Ngữ cảnh đề bài và đáp án đúng (nếu có).
            llm_caller: Callable(prompt: str) -> dict — hàm gọi LLM từ bên ngoài (tùy chọn).
        """
        # =====================================================================
        # ── TẦNG 1: FAST-PATH ROUTER (Xử lý siêu tốc bằng Code Python) ──────
        # =====================================================================
        text_clean = self._normalize_text(latest_message)
        words = text_clean.split()
        word_count = len(words)

        # 1.1 Blacklist từ xấu / xúc phạm
        if self._profanity_pattern.search(text_clean):
            return {
                "selected_agent": "SAFETY",
                "task_description": "Học sinh sử dụng từ ngữ không phù hợp. Hãy nhắc nhở nhẹ nhàng và hướng học sinh trở lại bài học.",
                "routing_scratchpad": f"[Fast-Path SAFETY]: Phát hiện từ ngữ không phù hợp trong tin nhắn.",
                "is_fallback": False,
            }

        # 1.2 Chào hỏi ngắn (< 5 từ)
        if word_count < 5 and any(g in text_clean for g in self.GREETING_KEYWORDS):
            return {
                "selected_agent": "SAFETY",
                "task_description": "Học sinh nhắn chào hỏi hoặc làm quen. Hãy chào lại thân thiện, ngắn gọn và hỏi học sinh cần hỗ trợ bài học nào.",
                "routing_scratchpad": f"[Fast-Path SAFETY]: Phát hiện chào hỏi ngắn ({word_count} từ).",
                "is_fallback": False,
            }

        # 1.3 Off-topic / Rủ chơi game (< 6 từ)
        if word_count < 6 and any(o in text_clean for o in self.OFFTOPIC_KEYWORDS):
            return {
                "selected_agent": "SAFETY",
                "task_description": "Học sinh nói chuyện ngoài lề hoặc rủ chơi game. Hãy từ chối khéo léo và kéo sự chú ý về việc học.",
                "routing_scratchpad": f"[Fast-Path SAFETY]: Phát hiện nội dung ngoài lề / rủ chơi game.",
                "is_fallback": False,
            }

        # 1.4 Cầu cứu / Mở bài
        if any(h in text_clean for h in self.HELP_KEYWORDS):
            return {
                "selected_agent": "SCAFFOLDING",
                "task_description": "Học sinh cần gợi mở bước đầu. Hãy dùng phương pháp Socratic định hướng bước đầu tiên, không giải hộ.",
                "routing_scratchpad": f"[Fast-Path SCAFFOLDING]: Phát hiện tín hiệu cần trợ giúp.",
                "is_fallback": False,
            }

        # 1.5 Chưa có lịch sử hội thoại và không nộp đáp án
        is_empty_history = not history_text.strip() or history_text.strip() == "(Đây là tin nhắn đầu tiên trong phiên này)"
        student_val, _ = self._extract_math_value(text_clean)
        if is_empty_history and student_val is None:
            return {
                "selected_agent": "SCAFFOLDING",
                "task_description": "Học sinh bắt đầu bài học mới. Hãy chào đón và đặt câu hỏi gợi mở đầu tiên để bắt đầu buổi học.",
                "routing_scratchpad": "[Fast-Path SCAFFOLDING]: Bắt đầu phiên học mới (lịch sử rỗng).",
                "is_fallback": False,
            }

        # 1.6 So Khớp Toán Học (REFLECTION vs MISCONCEPTION)
        correct_solution = None
        if problem_context:
            correct_solution = (
                problem_context.get("correctSolution")
                or problem_context.get("correct_solution")
            )

        if correct_solution and word_count < 8:
            student_frac, student_raw = self._extract_math_value(latest_message)
            expected_frac, expected_raw = self._extract_math_value(str(correct_solution))

            if student_frac is not None and expected_frac is not None:
                if student_frac == expected_frac:
                    return {
                        "selected_agent": "REFLECTION",
                        "task_description": f"Học sinh đã trả lời đúng kết quả {student_raw}. Hãy yêu cầu học sinh giải thích các bước tư duy để củng cố kiến thức.",
                        "routing_scratchpad": f"[Fast-Path REFLECTION]: Học sinh tính đúng ({student_raw} == {expected_raw}).",
                        "is_fallback": False,
                    }
                else:
                    return {
                        "selected_agent": "MISCONCEPTION",
                        "task_description": f"Học sinh tính ra {student_raw} là chưa chính xác (đáp án chuẩn là {expected_raw}). Hãy gợi mở để học sinh tự tìm ra lỗi sai.",
                        "routing_scratchpad": f"[Fast-Path MISCONCEPTION]: Học sinh tính sai ({student_raw} != {expected_raw}).",
                        "is_fallback": False,
                    }

        # =====================================================================
        # ── TẦNG 2: SLOW-PATH FALLBACK (Gọi LLM từ bên ngoài) ───────────────
        # =====================================================================
        if llm_caller is not None:
            try:
                prompt = build_orchestrator_prompt(
                    history_text=history_text or "(Chưa có lịch sử)",
                    latest_message=latest_message,
                    problem_context=problem_context,
                )
                parsed = llm_caller(prompt)
                selected_agent = parsed.get("selected_agent", "SCAFFOLDING")
                task_description = parsed.get(
                    "task_description",
                    f"Hỗ trợ học sinh theo phương pháp Socratic: {latest_message}",
                )
                scratchpad = parsed.get("routing_scratchpad", "Phân tích ngữ cảnh hoàn tất.")
                return {
                    "selected_agent": selected_agent,
                    "task_description": task_description,
                    "routing_scratchpad": f"[Slow-Path LLM]: {scratchpad}",
                    "is_fallback": True,
                }
            except Exception as e:
                print(f"[OrchestratorAgent.route_sync] Slow-Path LLM error, falling back: {e}")

        # Fallback an toàn mặc định
        return {
            "selected_agent": "SCAFFOLDING",
            "task_description": f"Học sinh nhắn: '{latest_message}'. Hãy hỗ trợ gợi mở từng bước theo phương pháp Socratic.",
            "routing_scratchpad": f"[Slow-Path Default Fallback]: Tin nhắn phức tạp ({word_count} từ), định tuyến mặc định SCAFFOLDING.",
            "is_fallback": True,
        }


# =============================================================================
# KIỂM THỬ ĐỘC LẬP (5 TEST CASES THEO YÊU CẦU)
# =============================================================================
async def _run_tests() -> None:
    agent = OrchestratorAgent()

    print("=" * 80)
    print("CHẠY KIỂM THỬ HYBRID ORCHESTRATOR AGENT (FAST-PATH & SLOW-PATH)")
    print("=" * 80)

    # -------------------------------------------------------------------------
    # TEST CASE 1: Câu chào ngắn -> Fast-path SAFETY
    # -------------------------------------------------------------------------
    t1_msg = "Chào thầy ạ"
    res1 = await agent.route(t1_msg)
    print("\n--- TEST CASE 1: Câu chào ngắn ---")
    print(f"Tin nhắn: '{t1_msg}'")
    print(f"Agent: {res1['selected_agent']} | Fallback: {res1['is_fallback']}")
    print(f"Scratchpad: {res1['routing_scratchpad']}")
    print(f"Task: {res1['task_description']}")
    assert res1["selected_agent"] == "SAFETY", "Test Case 1 phải ra SAFETY!"
    assert res1["is_fallback"] is False, "Test Case 1 phải là Fast-Path (is_fallback=False)!"

    # -------------------------------------------------------------------------
    # TEST CASE 2: Học sinh nộp đáp án đúng -> Fast-path REFLECTION
    # -------------------------------------------------------------------------
    t2_msg = "dạ bằng 11/24"
    t2_ctx = {"correctSolution": "11/24", "problemText": "Tính -3/8 + 5/6"}
    res2 = await agent.route(t2_msg, problem_context=t2_ctx)
    print("\n--- TEST CASE 2: Học sinh nộp đáp án đúng ---")
    print(f"Tin nhắn: '{t2_msg}' | Đáp án chuẩn: {t2_ctx['correctSolution']}")
    print(f"Agent: {res2['selected_agent']} | Fallback: {res2['is_fallback']}")
    print(f"Scratchpad: {res2['routing_scratchpad']}")
    print(f"Task: {res2['task_description']}")
    assert res2["selected_agent"] == "REFLECTION", "Test Case 2 phải ra REFLECTION!"
    assert res2["is_fallback"] is False, "Test Case 2 phải là Fast-Path (is_fallback=False)!"

    # -------------------------------------------------------------------------
    # TEST CASE 3: Học sinh nộp đáp án sai -> Fast-path MISCONCEPTION
    # -------------------------------------------------------------------------
    t3_msg = "em tính ra 22/24"
    t3_ctx = {"correctSolution": "11/24", "problemText": "Tính -3/8 + 5/6"}
    res3 = await agent.route(t3_msg, problem_context=t3_ctx)
    print("\n--- TEST CASE 3: Học sinh nộp đáp án sai ---")
    print(f"Tin nhắn: '{t3_msg}' | Đáp án chuẩn: {t3_ctx['correctSolution']}")
    print(f"Agent: {res3['selected_agent']} | Fallback: {res3['is_fallback']}")
    print(f"Scratchpad: {res3['routing_scratchpad']}")
    print(f"Task: {res3['task_description']}")
    assert res3["selected_agent"] == "MISCONCEPTION", "Test Case 3 phải ra MISCONCEPTION!"
    assert res3["is_fallback"] is False, "Test Case 3 phải là Fast-Path (is_fallback=False)!"

    # -------------------------------------------------------------------------
    # TEST CASE 4: Học sinh kêu bí bài -> Fast-path SCAFFOLDING
    # -------------------------------------------------------------------------
    t4_msg = "bài này làm sao hả thầy em bí rồi"
    res4 = await agent.route(t4_msg)
    print("\n--- TEST CASE 4: Học sinh kêu bí bài ---")
    print(f"Tin nhắn: '{t4_msg}'")
    print(f"Agent: {res4['selected_agent']} | Fallback: {res4['is_fallback']}")
    print(f"Scratchpad: {res4['routing_scratchpad']}")
    print(f"Task: {res4['task_description']}")
    assert res4["selected_agent"] == "SCAFFOLDING", "Test Case 4 phải ra SCAFFOLDING!"
    assert res4["is_fallback"] is False, "Test Case 4 phải là Fast-Path (is_fallback=False)!"

    # -------------------------------------------------------------------------
    # TEST CASE 5: Câu giải thích dài -> Kích hoạt Fallback
    # -------------------------------------------------------------------------
    t5_msg = (
        "Đầu tiên em quy đồng mẫu số của hai phân số bằng cách nhân tử và mẫu "
        "của phân số thứ nhất với 3 rồi lấy phân số thứ hai nhân với 4, sau đó "
        "em cộng hai tử số lại nhưng ra số lớn quá thầy ạ, em không biết bước "
        "tiếp theo nên làm gì."
    )
    res5 = await agent.route(t5_msg)
    print("\n--- TEST CASE 5: Câu giải thích dài (Kích hoạt Fallback) ---")
    print(f"Tin nhắn: '{t5_msg[:80]}...'")
    print(f"Agent: {res5['selected_agent']} | Fallback: {res5['is_fallback']}")
    print(f"Scratchpad: {res5['routing_scratchpad']}")
    print(f"Task: {res5['task_description']}")
    assert res5["is_fallback"] is True, "Test Case 5 phải kích hoạt Slow-Path Fallback (is_fallback=True)!"

    print("\n" + "=" * 80)
    print("TẤT CẢ 5 TEST CASES ĐỀU HOÀN THÀNH CHÍNH XÁC 100%! 🎉")
    print("=" * 80)


if __name__ == "__main__":
    asyncio.run(_run_tests())
