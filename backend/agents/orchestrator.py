"""
OrchestratorAgent - Bộ điều phối phân luồng câu hỏi học sinh theo KIẾN TRÚC ZERO-API.

Toàn bộ logic định tuyến chạy 100% cục bộ (Offline), không gọi Gemini API.
Phản hồi trong < 5ms, tiết kiệm 100% quota cho Tutor Agent.

Kiến trúc 3 Trụ cột:
  Trụ 1 (Structural Pattern Engine) : Regex + Ngữ pháp câu + Toán học (~0ms).
  Trụ 2 (ML Semantic Router)        : TF-IDF + Logistic Regression cục bộ (~2ms).
  Trụ 3 (State Machine)             : Suy luận từ ngữ cảnh lịch sử hội thoại (~0ms).
"""

import asyncio
import re
import pathlib
from fractions import Fraction
from typing import Any, Dict, List, Optional, Tuple, TypedDict

# ── Toán học nâng cao: sympy để đánh giá biểu thức ─────────────────────────
try:
    import sympy
    _SYMPY_AVAILABLE = True
except ImportError:
    sympy = None
    _SYMPY_AVAILABLE = False

# ── Joblib để load ML Model ──────────────────────────────────────────────────
try:
    import joblib
    _JOBLIB_AVAILABLE = True
except ImportError:
    joblib = None
    _JOBLIB_AVAILABLE = False

# ── Settings ─────────────────────────────────────────────────────────────────
try:
    from config import settings
except ImportError:
    try:
        from ..config import settings
    except ImportError:
        settings = None


# =============================================================================
# TypedDict
# =============================================================================
class RoutingResult(TypedDict):
    """Cấu trúc dữ liệu kết quả phân luồng của Orchestrator."""
    selected_agent: str      # "SCAFFOLDING" | "MISCONCEPTION" | "KNOWLEDGE_TRACING" | "SAFETY"
    task_description: str    # Chỉ đạo cụ thể cho agent tiếp theo (< 3 câu)
    routing_scratchpad: str  # Ghi chú suy luận nội bộ


# =============================================================================
# Template Engine — Sinh task_description chuẩn chỉnh, không cần LLM
# =============================================================================
def _build_task_description(
    agent: str,
    message: str,
    problem_context: Optional[dict] = None,
    student_ans: Optional[str] = None,
    expected_ans: Optional[str] = None,
) -> str:
    """
    Dynamic Template Engine — sinh task_description có ngữ cảnh bài học.
    Thay thế hoàn toàn việc để Gemini tự viết task_description.
    """
    problem_text = ""
    if problem_context:
        problem_text = (
            problem_context.get("problemText")
            or problem_context.get("problem_text")
            or ""
        )

    if agent == "SAFETY":
        return (
            f"Học sinh đang giao tiếp ngoài bài học: '{message[:60]}'. "
            "Hãy phản hồi thân thiện, lịch sự và dẫn dắt học sinh quay lại tập trung vào bài toán."
        )

    if agent == "KNOWLEDGE_TRACING":
        topic = message.replace("là gì", "").replace("thầy ơi", "").replace("vậy thầy", "").strip()
        return (
            f"Học sinh đang hỏi về khái niệm/lý thuyết: '{topic[:50]}'. "
            "Đặt 1-2 câu hỏi ngắn thăm dò để xác định học sinh đang hiểu đến đâu "
            "trước khi giải thích. Không giảng ngay, phải kiểm tra nền tảng trước."
        )

    if agent == "MISCONCEPTION":
        if student_ans and expected_ans:
            return (
                f"Học sinh nộp đáp án '{student_ans}' — chưa chính xác (đáp án đúng: '{expected_ans}'). "
                f"{'Bài: ' + problem_text[:60] + '. ' if problem_text else ''}"
                "Dùng câu hỏi Socratic để học sinh tự tìm ra bước tính sai. "
                "Tuyệt đối không tiết lộ đáp án đúng."
            )
        return (
            f"Học sinh đang hiểu sai hoặc tính sai: '{message[:60]}'. "
            "Xác định chính xác bước sai và đặt câu hỏi gợi mở để học sinh tự phát hiện lỗi."
        )

    # SCAFFOLDING (default)
    if problem_text:
        return (
            f"Học sinh cần hỗ trợ bài: '{problem_text[:70]}'. "
            "Dùng phương pháp Socratic: đặt câu hỏi gợi mở cho bước tiếp theo, "
            "tuyệt đối không giải hộ toàn bộ bài."
        )
    return (
        "Học sinh cần được dẫn dắt từng bước. "
        "Dùng phương pháp Socratic: hỏi về bước học sinh vừa làm, "
        "rồi đặt câu hỏi cho bước tiếp theo. Không giải hộ."
    )


# =============================================================================
# OrchestratorAgent
# =============================================================================
class OrchestratorAgent:
    """
    Orchestrator Agent điều phối câu hỏi học sinh theo KIẾN TRÚC ZERO-API (100% Cục bộ).

    Trụ cột 1 — Structural Pattern Engine : Regex, Ngữ pháp câu, Toán học (~0ms, 0 API).
    Trụ cột 2 — ML Semantic Router        : TF-IDF + Logistic Regression (~2ms, 0 API).
    Trụ cột 3 — State Machine             : Suy luận từ ngữ cảnh hội thoại (~0ms, 0 API).
    """

    # ── Danh sách từ xấu / xúc phạm ─────────────────────────────────────────
    PROFANITY_LIST: tuple = (
        "đm", "dcm", "dm", "vcl", "vl", "đĩ", "cặc", "lồn",
        "chó chết", "ngu ngốc", "chết đi", "cút đi", "mẹ mày",
        "thằng chó", "địt", "mẹ kiếp",
    )

    # ── Từ bắt đầu lời chào (dùng cho startswith) ────────────────────────────
    GREETING_STARTS: tuple = (
        "chào", "hi ", "hi\n", "hello", "alo ", "alo\n",
        "helo", "hế lô", "hé lô", "hey ", "yo ", "ê thầy",
    )
    GREETING_EXACT: tuple = ("hi", "alo", "hey", "yo", "ê")

    # ── Tín hiệu "đang hỏi bài học" — nếu có trong câu chào thì KHÔNG route SAFETY ──
    STUDY_SIGNALS: tuple = (
        "bài", "làm sao", "chỉ em", "hướng dẫn", "tính",
        "giải", "khái niệm", "là gì", "đáp án", "bước",
        "phân số", "mẫu số", "tử số", "quy đồng", "bcnn", "ucln",
    )

    # ── Tín hiệu ngoài lề (luôn là SAFETY, dù dài bao nhiêu từ) ─────────────
    OFFTOPIC_SIGNALS: tuple = (
        # 1. Câu hỏi về bản chất & danh tính (Identity)
        "thầy là ai", "thầy là máy", "thầy là robot", "thầy là bot", "thầy là ai vậy",
        "thầy có thật không", "người thật hay máy", "có phải người thật",
        "trí tuệ nhân tạo", "thầy có cảm xúc không", "thầy biết suy nghĩ không", "thầy có linh hồn không",
        
        # 2. Câu hỏi về nguồn gốc & công nghệ (Technology & Origin)
        "ai tạo ra thầy", "ai lập trình", "tác giả của thầy", "ai làm ra thầy", "ai đẻ ra thầy",
        "thầy dùng công nghệ", "thầy dùng chatgpt", "thầy dùng gemini", "thầy dùng gpt", "thầy là ai", 
        "hệ thống của thầy", "thầy từ đâu đến", "app này của ai", "phần mềm này của ai",
        "ai code ra", "viết bằng ngôn ngữ gì", "dữ liệu của thầy",
        
        # 3. Đời sống cá nhân ảo (Virtual Personal Life)
        "thầy mấy tuổi", "thầy bao nhiêu tuổi", "thầy sinh năm bao nhiêu",
        "thầy có người yêu chưa", "thầy có vợ chưa", "người yêu của thầy",
        "thầy ăn cơm chưa", "nhà thầy ở đâu", "thầy quê ở đâu", "thầy ở tỉnh nào",
        "thầy ngủ chưa", "thầy thích gì", "thầy cung gì", "thầy có fb không", "facebook của thầy",
        
        # 4. Giải trí & Tán gẫu ngoài lề (Entertainment & Off-topic)
        "chơi game", "liên quân", "free fire", "roblox", "pubg", "minecraft", "playstation",
        "yêu đương", "tình yêu", "bạn gái", "bạn trai", "thất tình", "crush",
        "nghỉ học", "không muốn học", "học làm gì", "học mệt quá", "chán học",
        "kể chuyện", "nói chuyện vui", "hát đi", "kể chuyện ma", "kể chuyện cười",
        "thầy biết hát không", "chơi nối chữ", "đố vui", "tán gẫu",
    )

    # ── Từ khóa cầu cứu / cần gợi ý (SCAFFOLDING) ────────────────────────────
    HELP_SIGNALS: tuple = (
        # ── Yêu cầu hướng dẫn ───────────────────────────────────────────────
        "bài này làm sao", "làm sao thầy", "làm thế nào",
        "chỉ em", "chỉ mình", "hướng dẫn",
        "bài này lm sao", "lm sao thầy", "lm thế nào",
        # ── Bí / chịu thua ──────────────────────────────────────────────────
        "bí rồi", "chịu rồi", "không biết làm", "ko biết làm",
        "k biết làm", "không biết bắt đầu", "ko biết bắt đầu",
        "bí quá", "tắc rồi", "stuck rồi", "em bí", "em tắc",
        "không biết tiếp theo", "ko biết tiếp theo", "k biết tiếp",
        # ── Nhờ giúp đỡ ─────────────────────────────────────────────────────
        "giúp em", "cứu em", "giúp mình", "giúp e", "cứu e",
        "help em", "help mình", "help thầy", "ae giúp",
        # ── Gợi ý ───────────────────────────────────────────────────────────
        "gợi ý đi", "cho em gợi ý", "gợi ý nhỏ", "hint đi",
        "hint thầy", "cho hint", "gợi ý thôi", "1 gợi ý thôi",
        # ── Hỏi bước tiếp theo ──────────────────────────────────────────────
        "bước tiếp theo làm gì", "tiếp theo làm gì",
        "bước tiếp làm gì", "tiếp theo lm gì", "làm gì tiếp",
        "lm gì tiếp", "tiếp theo là gì", "next step",
        # ── Không hiểu đề ───────────────────────────────────────────────────
        "không hiểu đề", "ko hiểu đề", "k hiểu đề",
        "chưa làm được", "chưa lm được",
        "bắt đầu từ đâu", "bắt đầu ntn", "bắt đầu từ đâu thầy",
        # ── Kiểm tra bước đang làm ──────────────────────────────────────────
        "em làm vậy đúng k", "em làm vậy đúng ko", "em làm đúng chưa",
        "thầy xem giúp em", "thầy check giúp", "check hộ em",
        "em làm đến đây rồi", "em mới làm đến đây",
        # ── Teen code không biết ─────────────────────────────────────────────
        "ko bt ạ", "ko bt á", "ko biết ạ", "ko biết á",
        "k bt ạ", "k biết ạ", "k biết á",
        "không bt ạ", "không bt á",
        "chưa bt ạ", "chưa bt á", "chưa biết ạ", "chưa biết á",
        "em chưa bt", "em ko bt", "em k bt",
    )

    # ── Tín hiệu hỏi lý thuyết / khái niệm ──────────────────────────────────
    THEORY_SIGNALS: tuple = (
        # ── Cấu trúc câu hỏi khái niệm (viết đầy đủ) ───────────────────────
        "là gì", "là cái gì", "là cái nào", "là số nào", "là chỗ nào",
        "thế nào là", "như thế nào là", "ntn là",
        "định nghĩa", "khái niệm", "có nghĩa là gì", "nghĩa là gì",
        # ── Ôn tập / nhắc lại ───────────────────────────────────────────────
        "ôn tập", "ôn lại", "nhắc lại", "nhắc em", "nhắc lại đi",
        "ôn lại kiến thức", "ôn kiến thức", "ôn bài", "nhớ lại",
        "em quên", "em ko nhớ", "em k nhớ", "em chưa nhớ",
        "quên mất cách", "quên cách", "không nhớ công thức", "ko nhớ công thức",
        "k nhớ công thức", "nhắc em lý thuyết", "ôn lý thuyết",
        # ── Chưa hiểu / cần giải thích ──────────────────────────────────────
        "giải thích lại", "giải thích cho em", "giải thích đi",
        "chưa hiểu khái niệm", "không hiểu khái niệm", "ko hiểu khái niệm",
        "k hiểu khái niệm", "chưa hiểu phần", "không hiểu phần",
        "chưa hiểu đoạn", "em chưa hiểu cái", "em k hiểu cái",
        "em ko hiểu cái", "em chưa rõ", "em không rõ", "em ko rõ",
        # ── Hỏi ví dụ minh họa ──────────────────────────────────────────────
        "kiến thức nền", "ví dụ minh họa", "cho em ví dụ",
        "ví dụ đi", "ví dụ thế nào", "ví dụ cụ thể", "ví dụ cho em",
        "dùng ví dụ", "lấy ví dụ",
        # ── Hỏi lý do / tại sao ─────────────────────────────────────────────
        "tại sao phải", "tại sao lại", "tại sao mình", "tại sao cần",
        "vì sao phải", "vì sao lại", "sao phải", "sao lại phải",
        # ── So sánh / phân biệt ──────────────────────────────────────────────
        "khác nhau thế nào", "khác nhau ntn", "khác nhau ở đâu",
        "phân biệt", "so sánh", "giống nhau không",
        "khác gì", "khác j", "khác nhau j",
        # ── Dùng để làm gì ──────────────────────────────────────────────────
        "dùng để làm gì", "dùng để làm j", "có tác dụng gì", "có tác dụng j",
        "để làm gì", "để làm j", "có ích gì", "dùng khi nào",
        # ── Teen code / viết tắt học sinh hay dùng ──────────────────────────
        "là j vậy", "là j thầy", "là j ạ", "là j á",
        "là cái j", "là cái j vậy", "là cái j thầy",
        "nghĩa là j", "có nghĩa là j",
        "ntn thầy", "ntn ạ", "ntn á", "hiểu ntn", "tính ntn",
        "lm ntn", "làm ntn", "làm ntn thầy",
        "cách tính ntn", "cách làm ntn", "giải ntn",
        # ── Hỏi thẳng về bộ phận phân số ────────────────────────────────────
        "tử là cái nào", "mẫu là cái nào", "tử là số nào", "mẫu là số nào",
        "tử là gì", "mẫu là gì", "tử số là gì", "mẫu số là gì",
        "tử ở đâu", "mẫu ở đâu", "số nào là tử", "số nào là mẫu",
        "ts là gì", "ms là gì", "ts là cái nào", "ms là cái nào",
        # ── Hỏi về BCNN / UCLN ──────────────────────────────────────────────
        "bcnn là gì", "bcnn là j", "ucln là gì", "ucln là j",
        "bội là gì", "bội là j", "ước là gì", "ước là j",
        "bội chung là gì", "ước chung là gì",
        # ── Hỏi về cách tính / công thức ────────────────────────────────────
        "công thức là gì", "công thức tính", "cách tính là gì",
        "quy tắc là gì", "quy tắc tính", "em chưa biết công thức",
        "công thức nào", "áp dụng công thức nào",
    )

    # ── Mẫu câu lỗi sai rõ ràng (MISCONCEPTION) ──────────────────────────────
    MISCONCEPTION_SIGNALS: tuple = (
        "em nghĩ phải", "em tưởng phải", "em tưởng là",
        "em lấy tử cộng tử mẫu cộng mẫu",
        "em cộng cả tử cả mẫu",
        "em nhân chéo",
        "em tính nhầm", "em cộng nhầm", "em nhân nhầm",
        "hình như em sai", "em sai chỗ nào", "chỗ nào em sai",
        "em tưởng âm nhân âm ra âm",
        "em tưởng trừ số âm thì cũng trừ",
        # ── Teen code / viết tắt lỗi sai ─────────────────────────────────────
        "em tưởng vậy", "em nghĩ vậy mà", "em nghĩ khác",
        "em hiểu nhầm", "em nhớ nhầm", "em học nhầm",
        "hình như sai rồi", "chắc em sai", "em sai r",
        "sai ở đâu", "sai chỗ nào", "em tính sai không",
    )

    # ── ML Confidence threshold (hạ xuống 60% vì dataset lớn hơn) ───────────
    ML_CONFIDENCE_THRESHOLD = 0.60

    def __init__(self, model_name: Optional[str] = None, **kwargs: Any) -> None:
        self.model_name = model_name
        # Pre-compile regex profanity
        escaped = [re.escape(w) for w in self.PROFANITY_LIST]
        self._profanity_re = re.compile(
            rf"\b({'|'.join(escaped)})\b",
            re.IGNORECASE | re.UNICODE,
        )

        # Pattern câu hỏi lý thuyết — mở rộng bắt thêm teen code: "là j", "là cái j", "ntn là"
        self._theory_re = re.compile(
            r"(.+)\s+(là gì|là cái gì|là j|là cái j|là số gì|là số nào|là cái nào)\s*[?]?$"
            r"|^(thế nào là|ntn là|như thế nào là|định nghĩa|giải thích)\s+.+",
            re.IGNORECASE,
        )

        # Pattern biểu thức toán học thuần
        self._math_expr_re = re.compile(
            r"[\d\s\+\-\*\/\(\)\^\.x]{3,}",
            re.IGNORECASE,
        )

        # Load Local ML Model
        self._local_model = None
        _model_path = pathlib.Path(__file__).parent / "local_orchestrator.pkl"
        if _JOBLIB_AVAILABLE and _model_path.exists():
            try:
                self._local_model = joblib.load(_model_path)
                print(f"[OrchestratorAgent] ✅ Local ML Model loaded ({_model_path.stat().st_size // 1024}KB)")
            except Exception as e:
                print(f"[OrchestratorAgent] ⚠️  Không load được ML Model: {e}")
        else:
            print(f"[OrchestratorAgent] ⚠️  ML Model không có — chạy train_local_model.py trước.")

        print("[OrchestratorAgent] 🚀 Zero-API Mode — Gemini KHÔNG được dùng để định tuyến.")

    # =========================================================================
    # Helpers
    # =========================================================================
    @staticmethod
    def _normalize(text: str) -> str:
        return re.sub(r"\s+", " ", text.lower()).strip() if text else ""

    @staticmethod
    def _extract_fraction(text: str) -> Tuple[Optional[Fraction], Optional[str]]:
        """Trích xuất số/phân số từ văn bản, bỏ qua 'câu 1', 'bài 2'."""
        s = re.sub(r"\b(câu|bài|trang|đề)\s*\d+\b", "", text, flags=re.IGNORECASE)
        s = s.replace(",", ".")
        matches = list(re.finditer(r"-?\d+(?:/\d+|\.\d+)?", s))
        if not matches:
            return None, None
        cand = next((m.group(0) for m in matches if "/" in m.group(0) or "." in m.group(0)), None)
        if not cand:
            cand = matches[-1].group(0)
        try:
            if "/" in cand:
                n, d = cand.split("/")
                return (Fraction(int(n), int(d)), cand) if int(d) != 0 else (None, None)
            elif "." in cand:
                return Fraction(cand), cand
            else:
                return Fraction(int(cand)), cand
        except Exception:
            return None, None

    @staticmethod
    def _eval_math_expr(text: str) -> Optional[Fraction]:
        """
        Đánh giá biểu thức toán học đơn giản bằng sympy.
        Hỗ trợ: 3x3+5, (2+3)*4, 2^3, 1/2+1/3, v.v.
        """
        if not _SYMPY_AVAILABLE:
            return None
        # Chuẩn hóa: x → *, ^ → **
        expr = re.sub(r"(\d)\s*x\s*(\d)", r"\1*\2", text, flags=re.IGNORECASE)
        expr = expr.replace("^", "**")
        # Lọc lấy biểu thức toán từ văn bản
        m = re.search(r"[\d\s\+\-\*\/\(\)\*\.]+", expr)
        if not m:
            return None
        try:
            result = sympy.sympify(m.group(0).strip())
            return Fraction(result.p, result.q) if hasattr(result, "p") else Fraction(float(result))
        except Exception:
            return None

    @staticmethod
    def _last_agent_from_history(history_text: str) -> Optional[str]:
        """
        Trụ cột 3 — Trích xuất agent cuối cùng từ lịch sử hội thoại.
        Hỗ trợ nhiều format khác nhau của history_text.
        """
        if not history_text:
            return None

        AGENTS = ("MISCONCEPTION", "SCAFFOLDING", "KNOWLEDGE_TRACING", "SAFETY")

        # Format 1: [Agent: MISCONCEPTION] hoặc Agent: MISCONCEPTION
        patterns = [
            r"\[Agent:\s*(MISCONCEPTION|SCAFFOLDING|KNOWLEDGE_TRACING|SAFETY)\]",
            r"agent_role[=:\s]+(MISCONCEPTION|SCAFFOLDING|KNOWLEDGE_TRACING|SAFETY)",
            r"agent[=:\s]+(MISCONCEPTION|SCAFFOLDING|KNOWLEDGE_TRACING|SAFETY)",
            r"\b(MISCONCEPTION|SCAFFOLDING|KNOWLEDGE_TRACING|SAFETY)\b",
        ]
        for p in patterns:
            matches = re.findall(p, history_text, re.IGNORECASE)
            if matches:
                return matches[-1].upper()

        return None

    def _no_study_intent(self, text: str) -> bool:
        """Kiểm tra câu không chứa tín hiệu hỏi bài học."""
        return not any(s in text for s in self.STUDY_SIGNALS)

    # =========================================================================
    # Trụ cột 1: Structural Pattern Engine
    # =========================================================================
    def _structural_route(
        self,
        text_clean: str,
        original_message: str,
        problem_context: Optional[dict],
    ) -> Optional[RoutingResult]:
        """
        Trụ cột 1 — Phân luồng bằng quy tắc ngữ pháp và toán học tất định.
        Trả về None nếu không khớp bất kỳ phễu nào.
        """

        # 1.1 ── Profanity ────────────────────────────────────────────────────
        if self._profanity_re.search(text_clean):
            return RoutingResult(
                selected_agent="SAFETY",
                task_description=_build_task_description("SAFETY", original_message),
                routing_scratchpad="[Trụ1] Profanity detected.",
            )

        # 1.2 ── Off-topic tuyệt đối ──────────────────────────────────────────
        if any(s in text_clean for s in self.OFFTOPIC_SIGNALS):
            return RoutingResult(
                selected_agent="SAFETY",
                task_description=_build_task_description("SAFETY", original_message),
                routing_scratchpad=f"[Trụ1] Off-topic signal: '{text_clean[:40]}'",
            )

        # 1.3 ── Câu chào hỏi (Pattern-based, bắt mọi biến thể) ──────────────
        #  Điều kiện: Bắt đầu bằng từ chào VÀ không chứa tín hiệu bài học
        starts_greeting = (
            any(text_clean.startswith(g) for g in self.GREETING_STARTS)
            or text_clean in self.GREETING_EXACT
        )
        if starts_greeting and self._no_study_intent(text_clean):
            return RoutingResult(
                selected_agent="SAFETY",
                task_description=_build_task_description("SAFETY", original_message),
                routing_scratchpad=f"[Trụ1] Greeting pattern: '{text_clean[:40]}'",
            )

        # 1.4 ── Câu hỏi lý thuyết "X là gì?" / "thế nào là X" ───────────────
        if self._theory_re.search(text_clean) or any(s in text_clean for s in self.THEORY_SIGNALS):
            return RoutingResult(
                selected_agent="KNOWLEDGE_TRACING",
                task_description=_build_task_description("KNOWLEDGE_TRACING", original_message, problem_context),
                routing_scratchpad=f"[Trụ1] Theory question pattern: '{text_clean[:40]}'",
            )

        # 1.5 ── Tín hiệu lỗi sai rõ ràng (MISCONCEPTION explicit) ───────────
        if any(s in text_clean for s in self.MISCONCEPTION_SIGNALS):
            return RoutingResult(
                selected_agent="MISCONCEPTION",
                task_description=_build_task_description("MISCONCEPTION", original_message, problem_context),
                routing_scratchpad=f"[Trụ1] Explicit misconception signal: '{text_clean[:40]}'",
            )

        # 1.6 ── Tín hiệu cầu cứu / cần gợi ý ───────────────────────────────
        if any(s in text_clean for s in self.HELP_SIGNALS):
            return RoutingResult(
                selected_agent="SCAFFOLDING",
                task_description=_build_task_description("SCAFFOLDING", original_message, problem_context),
                routing_scratchpad=f"[Trụ1] Help signal: '{text_clean[:40]}'",
            )

        # 1.7 ── Lịch sử rỗng + Không nộp đáp án = bắt đầu bài học mới ───────
        # (Được gọi từ route() với tham số riêng, không xử lý ở đây)

        # 1.8 ── So khớp Toán học (Phân số / Biểu thức) với correctSolution ──
        correct_solution = None
        if problem_context:
            correct_solution = (
                problem_context.get("correctSolution")
                or problem_context.get("correct_solution")
            )
        if correct_solution:
            correct_frac, correct_raw = self._extract_fraction(str(correct_solution))
            if correct_frac is not None:
                # Kiểm tra xem câu có chứa toán tử toán học không (3x3+5, (2+3)*4...)
                _has_operator = bool(re.search(r"[\+\-\*\/\^\(\)x]", original_message, re.IGNORECASE))

                if _has_operator and _SYMPY_AVAILABLE:
                    # Ưu tiên eval biểu thức trước (3x3+5 → 14)
                    student_frac = self._eval_math_expr(original_message)
                    student_raw = original_message[:30] if student_frac is not None else None
                    if student_frac is None:
                        # Fallback về extract_fraction nếu sympy không parse được
                        student_frac, student_raw = self._extract_fraction(original_message)
                else:
                    # Không có toán tử → extract số/phân số trực tiếp
                    student_frac, student_raw = self._extract_fraction(original_message)

                if student_frac is not None:
                    if student_frac == correct_frac:
                        return RoutingResult(
                            selected_agent="SCAFFOLDING",
                            task_description=_build_task_description(
                                "SCAFFOLDING", original_message, problem_context
                            ) + f" (Học sinh tính đúng: {student_raw} ✓)",
                            routing_scratchpad=f"[Trụ1] Math match CORRECT: {student_raw} == {correct_raw}",
                        )
                    else:
                        return RoutingResult(
                            selected_agent="MISCONCEPTION",
                            task_description=_build_task_description(
                                "MISCONCEPTION", original_message, problem_context,
                                student_ans=student_raw, expected_ans=correct_raw,
                            ),
                            routing_scratchpad=f"[Trụ1] Math mismatch: {student_raw} != {correct_raw}",
                        )

        return None  # Không khớp → chuyển Trụ cột 2

    # =========================================================================
    # Trụ cột 2: ML Semantic Router
    # =========================================================================
    def _ml_route(self, text: str, problem_context: Optional[dict] = None) -> Optional[RoutingResult]:
        """
        Trụ cột 2 — Phân loại intent bằng Local ML Model (TF-IDF + Logistic Regression).
        Threshold: 60% (hạ từ 75% vì dataset lớn hơn, model ổn định hơn).
        """
        if self._local_model is None:
            return None
        try:
            proba = self._local_model.predict_proba([text])[0]
            max_prob = float(proba.max())
            predicted = self._local_model.classes_[proba.argmax()]

            if max_prob < self.ML_CONFIDENCE_THRESHOLD:
                print(f"[ML-Router] Phân vân: {predicted} ({max_prob:.1%}) < {self.ML_CONFIDENCE_THRESHOLD:.0%} → Trụ cột 3")
                return None

            task = _build_task_description(predicted, text, problem_context)
            print(f"[ML-Router ⚡] {predicted} ({max_prob:.1%})")
            return RoutingResult(
                selected_agent=predicted,
                task_description=task,
                routing_scratchpad=f"[Trụ2 - ML Semantic Router]: {predicted} ({max_prob:.1%})",
            )
        except Exception as e:
            print(f"[ML-Router] Lỗi: {e}")
            return None

    # =========================================================================
    # Trụ cột 3: State Machine (Context Heuristics)
    # =========================================================================
    def _state_machine_route(
        self,
        text_clean: str,
        history_text: str,
        problem_context: Optional[dict],
        original_message: str,
    ) -> RoutingResult:
        """
        Trụ cột 3 — Suy luận từ ngữ cảnh bài học, không cần API.
        Đây là tầng cuối cùng, luôn trả về kết quả (không bao giờ trả None).

        Logic:
          1. Có correctSolution trong problem_context? → học sinh đang nộp đáp án → SCAFFOLDING.
          2. Agent cuối trong lịch sử là gì? → Tiếp tục theo ngữ cảnh đó.
          3. Mặc định → SCAFFOLDING.
        """
        # 3.1 Nếu có bài toán đang giải (problem_context) nhưng không có số nộp rõ ràng
        #     → Học sinh đang trong quá trình làm bài → SCAFFOLDING
        if problem_context and problem_context.get("correctSolution"):
            return RoutingResult(
                selected_agent="SCAFFOLDING",
                task_description=_build_task_description("SCAFFOLDING", original_message, problem_context),
                routing_scratchpad=f"[Trụ3 - StateMachine]: Bài toán đang mở → SCAFFOLDING.",
            )

        # 3.2 Kế thừa agent cuối từ lịch sử hội thoại
        last_agent = self._last_agent_from_history(history_text)
        if last_agent and last_agent in ("MISCONCEPTION", "KNOWLEDGE_TRACING"):
            return RoutingResult(
                selected_agent=last_agent,
                task_description=_build_task_description(last_agent, original_message, problem_context),
                routing_scratchpad=f"[Trụ3 - StateMachine]: Tiếp tục ngữ cảnh '{last_agent}' từ lịch sử.",
            )

        # 3.3 Mặc định an toàn
        return RoutingResult(
            selected_agent="SCAFFOLDING",
            task_description=_build_task_description("SCAFFOLDING", original_message, problem_context),
            routing_scratchpad=f"[Trụ3 - StateMachine]: Mặc định SCAFFOLDING.",
        )

    # =========================================================================
    # Public API: route() và route_sync()
    # =========================================================================
    async def route(
        self,
        latest_message: str,
        history_text: str = "",
        problem_context: Optional[dict] = None,
    ) -> RoutingResult:
        """
        Phân luồng tin nhắn học sinh — 100% cục bộ, không gọi API nào.

        Thứ tự:
          1. Trụ cột 1: Structural Pattern Engine
          2. Kiểm tra "lịch sử rỗng" (bắt đầu bài mới)
          3. Trụ cột 2: ML Semantic Router
          4. Trụ cột 3: State Machine
        """
        text_clean = self._normalize(latest_message)

        # ── Trụ cột 1 ────────────────────────────────────────────────────────
        result = self._structural_route(text_clean, latest_message, problem_context)
        if result is not None:
            return result

        # ── Phễu "Bắt đầu phiên học mới" ────────────────────────────────────
        is_empty_history = (
            not history_text.strip()
            or history_text.strip() == "(Đây là tin nhắn đầu tiên trong phiên này)"
        )
        if is_empty_history:
            # Kiểm tra có phải đang nộp số không (extract_fraction)
            student_val, _ = self._extract_fraction(text_clean)
            if student_val is None:
                return RoutingResult(
                    selected_agent="SCAFFOLDING",
                    task_description=_build_task_description("SCAFFOLDING", latest_message, problem_context),
                    routing_scratchpad="[Trụ1] Phiên học mới (lịch sử rỗng).",
                )

        # ── Trụ cột 2 ────────────────────────────────────────────────────────
        result = self._ml_route(text_clean, problem_context)
        if result is not None:
            return result

        # ── Trụ cột 3 ────────────────────────────────────────────────────────
        return self._state_machine_route(text_clean, history_text, problem_context, latest_message)

    def route_sync(
        self,
        latest_message: str,
        history_text: str = "",
        problem_context: Optional[dict] = None,
        llm_caller: Optional[Any] = None,  # Giữ signature tương thích nhưng KHÔNG dùng
    ) -> RoutingResult:
        """
        Phiên bản đồng bộ (sync) của route() — dùng trong context non-async.
        llm_caller được giữ trong signature để tương thích ngược nhưng không được dùng.
        """
        text_clean = self._normalize(latest_message)

        # Trụ cột 1
        result = self._structural_route(text_clean, latest_message, problem_context)
        if result is not None:
            return result

        # Phiên học mới
        is_empty_history = (
            not history_text.strip()
            or history_text.strip() == "(Đây là tin nhắn đầu tiên trong phiên này)"
        )
        if is_empty_history:
            student_val, _ = self._extract_fraction(text_clean)
            if student_val is None:
                return RoutingResult(
                    selected_agent="SCAFFOLDING",
                    task_description=_build_task_description("SCAFFOLDING", latest_message, problem_context),
                    routing_scratchpad="[Trụ1] Phiên học mới (lịch sử rỗng).",
                )

        # Trụ cột 2
        result = self._ml_route(text_clean, problem_context)
        if result is not None:
            return result

        # Trụ cột 3
        return self._state_machine_route(text_clean, history_text, problem_context, latest_message)


# =============================================================================
# KIỂM THỬ ĐỘC LẬP (8 TEST CASES)
# =============================================================================
async def _run_tests() -> None:
    agent = OrchestratorAgent()

    print("=" * 80)
    print("KIỂM THỬ ZERO-API ORCHESTRATOR (8 TEST CASES)")
    print("=" * 80)

    test_cases = [
        # (message, history, problem_context, expected_agent, description)
        (
            "Chào thầy ạ", "", None, "SAFETY",
            "TC1: Câu chào ngắn → Fast-Path SAFETY",
        ),
        (
            "chào thầy đáng yêu của em nhà", "", None, "SAFETY",
            "TC2: Câu chào biến thể dài → Structural Pattern SAFETY",
        ),
        (
            "dạ bằng 11/24", "", {"correctSolution": "11/24"}, "SCAFFOLDING",
            "TC3: Nộp đáp án đúng → Math Match SCAFFOLDING",
        ),
        (
            "em tính ra 22/24", "", {"correctSolution": "11/24"}, "MISCONCEPTION",
            "TC4: Nộp đáp án sai → Math Mismatch MISCONCEPTION",
        ),
        (
            "bài này làm sao hả thầy em bí rồi", "", None, "SCAFFOLDING",
            "TC5: Tín hiệu cầu cứu → SCAFFOLDING",
        ),
        (
            "phân số là gì thầy ơi",
            "Thầy: Hôm nay học phân số nhé!", None, "KNOWLEDGE_TRACING",
            "TC6: Câu hỏi lý thuyết → KNOWLEDGE_TRACING",
        ),
        (
            "3x3+5", "", {"correctSolution": "14"}, "SCAFFOLDING",
            "TC7: Biểu thức toán học đúng (3*3+5=14) → SCAFFOLDING khen",
        ),
        (
            "ủa vậy hả thầy", "Agent: MISCONCEPTION tại bước quy đồng", None, "MISCONCEPTION",
            "TC8: Câu mơ hồ → State Machine đọc ngữ cảnh MISCONCEPTION",
        ),
    ]

    passed = 0
    slow_path_used = False
    for msg, hist, ctx, expected, desc in test_cases:
        r = await agent.route(msg, history_text=hist, problem_context=ctx)
        ok = r["selected_agent"] == expected
        if ok:
            passed += 1
        if "Slow-Path" in r["routing_scratchpad"] or "Gemini" in r["routing_scratchpad"]:
            slow_path_used = True
        icon = "✅" if ok else "❌"
        print(f"\n{icon} {desc}")
        print(f"   Tin nhắn : '{msg}'")
        print(f"   Agent    : {r['selected_agent']} | Kỳ vọng: {expected}")
        print(f"   Path     : {r['routing_scratchpad']}")
        assert ok, f"FAIL: {desc} | Got {r['selected_agent']}, expected {expected}"

    print("\n" + "=" * 80)
    print(f"KẾT QUẢ: {passed}/{len(test_cases)} test cases passed.")
    if not slow_path_used:
        print("🎉 ZERO-API: Không có bất kỳ lần gọi Slow-Path / Gemini nào!")
    else:
        print("⚠️  Có lần gọi Slow-Path — kiểm tra lại logic.")
    print("=" * 80)


if __name__ == "__main__":
    asyncio.run(_run_tests())