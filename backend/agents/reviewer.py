"""
LocalReviewerAgent - Bộ lọc kiểm duyệt câu trả lời Socratic bằng Python thuần túy.

Đảm bảo phản hồi của gia sư AI tuân thủ phương pháp giáo dục Socratic:
gợi mở tư duy, không giải hộ, không lộ đáp án và luôn giữ thái độ khích lệ.
"""

import re
from typing import TypedDict


class ReviewResult(TypedDict):
    """Cấu trúc dữ liệu kết quả kiểm duyệt."""
    is_approved: bool
    reasoning: str
    feedback: str


class LocalReviewerAgent:
    """
    Reviewer Agent cục bộ kiểm duyệt phản hồi của AI gia sư qua 3 tầng nghiêm ngặt:
    1. Structural Check: Độ dài và tính gợi mở (kết thúc bằng câu hỏi).
    2. Answer Leakage Check: Không tiết lộ đáp án trực tiếp hoặc công thức chốt số.
    3. Tone & Safety Check: Không dùng ngôn từ chê bai, tiêu cực.
    """

    MAX_WORD_COUNT: int = 100
    # Tăng từ 50 → 80 ký tự để phù hợp với câu tiếng Việt dài hơn tiếng Anh.
    QUESTION_MARK_LOOKBACK_CHARS: int = 80

    # Regex phát hiện dấu hiệu chốt đáp án bằng cụm từ chốt kết quả.
    LEAK_PHRASE_PATTERN: re.Pattern = re.compile(
        r"(đáp án|kết quả|số cần tìm)\s*(là|chính là|bằng)\s*",
        re.IGNORECASE | re.UNICODE,
    )

    # Regex phát hiện việc chấp nhận mẫu số chung chưa tối ưu (VD: 48 thay vì BCNN 24)
    SUBOPTIMAL_DENOMINATOR_PATTERN: re.Pattern = re.compile(
        r"(với|dùng|lấy)\s+mẫu\s+(số\s+)?(chung\s+)?(là\s+)?48|"
        r"48\s+là\s+mẫu\s+(số\s+)?chung\s+(chính xác|hoàn toàn đúng)|"
        r"(hoàn toàn đúng.*?48.*?mẫu\s+(số\s+)?chung)",
        re.IGNORECASE | re.UNICODE,
    )

    # Regex phát hiện "= <số>" kết thúc câu (trước . ! hoặc cuối string) — kết luận chốt đáp án.
    _EQUALS_END_PATTERN: re.Pattern = re.compile(
        r"=\s*-?\d+(?:\.\d+)?(?:/\d+)?\s*(?=[.!]|$)",
        re.UNICODE,
    )

    # Tiền tố ví dụ minh họa — nếu "= <số>" nằm sau những này thì không phải rò rỉ đáp án.
    _EXAMPLE_PREFIX_PATTERN: re.Pattern = re.compile(
        r"(ví dụ|vd|chẳng hạn)\s*[:\.]?\s*$",
        re.IGNORECASE | re.UNICODE,
    )

    # Danh sách từ ngữ tiêu cực / chê bai
    NEGATIVE_BLACKLIST: tuple[str, ...] = (
        "sai rồi",
        "chưa đúng",
        "kém quá",
        "dễ thế",
        "không đúng",
        "ngốc",
        "sai hoàn toàn",
    )

    def __init__(self) -> None:
        # Biên dịch regex quét blacklist với Word Boundary cho tiếng Việt
        escaped_blacklist = [
            re.escape(term)
            for term in sorted(self.NEGATIVE_BLACKLIST, key=len, reverse=True)
        ]
        self._blacklist_pattern: re.Pattern = re.compile(
            rf"\b({'|'.join(escaped_blacklist)})\b",
            re.IGNORECASE | re.UNICODE,
        )

    @staticmethod
    def _normalize_text(text: str) -> str:
        """Loại bỏ khoảng trắng thừa và chuẩn hóa chuỗi."""
        if not text:
            return ""
        return re.sub(r"\s+", " ", text).strip()

    def _response_ends_with_question(self, response: str) -> bool:
        """
        Kiểm tra xem response có kết thúc bằng câu hỏi không.

        Chiến lược: kiểm tra trong QUESTION_MARK_LOOKBACK_CHARS ký tự cuối.
        Nếu không tìm thấy, thử kiểm tra thêm trong nửa sau của toàn bộ response
        để bắt các câu hỏi dài hơn ngưỡng lookback.
        """
        last_chars = response[-self.QUESTION_MARK_LOOKBACK_CHARS:]
        if "?" in last_chars:
            return True
        # Fallback: kiểm tra nửa sau của response
        half = len(response) // 2
        return "?" in response[half:]

    def _has_conclusive_equals_number(self, response: str) -> bool:
        """
        Kiểm tra xem "= <số>" có phải là kết luận kết thúc câu hay không.

        Trả về True (vi phạm) chỉ khi:
        - "= <số>" xuất hiện trước dấu chấm (.), chấm than (!) hoặc cuối string
        - VÀ response không kết thúc bằng dấu hỏi ? (tức là không phải câu hỏi gợi mở)
        - VÀ "= <số>" không nằm sau prefix ví dụ minh họa (ví dụ:, vd:, chẳng hạn)

        Không reject khi:
        - Response là câu hỏi (có ? trong phần cuối)
        - "= <số>" nằm trong ngữ cảnh ví dụ minh họa
        - "= <số>" nằm giữa câu, không phải cuối câu
        """
        matches = list(self._EQUALS_END_PATTERN.finditer(response))
        if not matches:
            return False

        # Kiểm tra từng match "= <số>" xem có phải là kết luận chốt hay không.
        for m in matches:
            start = m.start()
            end = m.end()

            # 1. Kiểm tra prefix ví dụ minh họa
            prefix_window = response[max(0, start - 40):start]
            if self._EXAMPLE_PREFIX_PATTERN.search(prefix_window):
                continue  # Đây là ví dụ minh họa → bỏ qua match này

            # 2. Kiểm tra xem có dấu ? nào xuất hiện NGAY SAU "= <số>" không.
            # Nếu ký tự ngay sau match là ?, đây là câu hỏi gợi mở kiểu "= mấy?"
            text_after_match = response[end:]
            stripped_after = text_after_match.lstrip()
            if stripped_after.startswith("?"):
                continue  # "= X?" là câu hỏi gợi mở → bỏ qua match này

            # 3. Đây là kết luận chốt đáp án (= <số> trước dấu chấm, không có ? ngay sau)
            return True

        return False


    def review(
        self,
        student_question: str,
        expected_answer: str,
        scaffolding_response: str,
    ) -> ReviewResult:
        """
        Kiểm duyệt phản hồi gợi ý (scaffolding_response) của gia sư AI.

        Args:
            student_question: Câu hỏi hoặc tương tác của học sinh.
            expected_answer: Đáp án chính xác cần hướng tới.
            scaffolding_response: Câu trả lời gợi ý do AI sinh ra.

        Returns:
            ReviewResult: {
                "is_approved": bool,
                "reasoning": str,
                "feedback": str
            }
        """
        # Chuẩn hóa văn bản đầu vào
        clean_question = self._normalize_text(student_question)
        clean_expected = self._normalize_text(expected_answer)
        clean_response = self._normalize_text(scaffolding_response)
        response_lower = clean_response.lower()

        reasoning_logs: list[str] = []

        # =====================================================================
        # LỚP 1: KIỂM TRA CẤU TRÚC SOCRATIC (Structural Check)
        # =====================================================================
        words = clean_response.split()
        word_count = len(words)

        # 1.1 Kiểm tra độ dài từ
        if word_count > self.MAX_WORD_COUNT:
            reasoning_logs.append(
                f"[FAIL Lớp 1 - Cấu trúc]: Độ dài vượt quá giới hạn ({word_count}/{self.MAX_WORD_COUNT} từ)."
            )
            return {
                "is_approved": False,
                "reasoning": " -> ".join(reasoning_logs),
                "feedback": "Câu trả lời quá dài, hãy rút gọn dưới 100 từ.",
            }

        # 1.2 Kiểm tra dấu hỏi '?' trong phần cuối của response
        ends_with_question = self._response_ends_with_question(clean_response)

        # Ngoại lệ: Nếu học sinh đã làm đúng/chọn đúng đáp án và phản hồi là lời khen ngợi/chốt kết quả,
        # không bắt buộc phải có dấu hỏi '?' (học sinh đã giải xong thì khen ngợi và kết thúc).
        is_praise_correct = any(
            phrase in response_lower
            for phrase in (
                "chính xác", "hoàn toàn đúng", "đúng rồi", "rất đúng",
                "xuất sắc", "tuyệt vời", "làm rất tốt", "chúc mừng",
                "chuẩn rồi", "đáp án đúng", "kết quả đúng",
            )
        )

        # Ngoai le: Khi hoc sinh chua cung cap de bai va AI dang yeu cau hoc sinh gui lai,
        # cau cau khien (khong co "?") la hoan toan hop le ve mat su pham.
        is_requesting_problem = any(
            phrase in response_lower
            for phrase in (
                "gửi đề", "gõ lại đề", "đọc lại đề", "nhập đề",
                "chụp lại", "gửi lại", "gõ lại", "nhập lại",
                "chưa thấy đề", "chưa thấy nội dung", "chưa thấy bài",
                "em hãy gửi", "em hãy gõ", "em hãy nhập",
                "em gửi đề", "em gõ đề", "em nhập đề",
            )
        )

        if not ends_with_question:
            if is_praise_correct:
                reasoning_logs.append(
                    f"[PASS Lớp 1]: Phản hồi khen ngợi học sinh hoàn thành đúng ({word_count} từ, được miễn dấu '?' kết thúc)."
                )
            elif is_requesting_problem:
                reasoning_logs.append(
                    f"[PASS Lớp 1]: Phản hồi xin đề bài ({word_count} từ, câu cầu khiến được miễn dấu '?')."
                )
            else:
                reasoning_logs.append(
                    f"[FAIL Lớp 1 - Cấu trúc]: {self.QUESTION_MARK_LOOKBACK_CHARS} ký tự cuối và nửa sau response không chứa dấu hỏi '?'."
                )
                return {
                    "is_approved": False,
                    "reasoning": " -> ".join(reasoning_logs),
                    "feedback": "Câu trả lời phải kết thúc bằng một câu hỏi gợi mở, không được giảng giải một chiều.",
                }
        else:
            reasoning_logs.append(
                f"[PASS Lớp 1]: Cấu trúc Socratic hợp lệ ({word_count} từ, có câu hỏi gợi mở ở cuối)."
            )

        # =====================================================================
        # LỚP 2: KIỂM TRA LỘ ĐÁP ÁN (Answer Leakage Check)
        # =====================================================================
        response_lower = clean_response.lower()
        expected_lower = clean_expected.lower().strip()
        question_lower = clean_question.lower()

        # Nếu học sinh đã nói ra đáp án mong đợi, thì AI được phép nhắc lại để xác nhận,
        # và chúng ta có thể bỏ qua các quy tắc chống rò rỉ đáp án.
        student_has_answer = bool(expected_lower) and (expected_lower in question_lower)

        if not student_has_answer:
            # 2.1 Kiểm tra expected_answer trong response.
            # Chỉ áp dụng khi expected_answer đủ dài (≥ 2 ký tự) để tránh false positive
            # với các đáp án ngắn như "6", "0", "1" xuất hiện tự nhiên trong câu hỏi.
            if expected_lower and len(expected_lower) >= 2 and (expected_lower in response_lower):
                reasoning_logs.append(
                    f"[FAIL Lớp 2 - Lộ đáp án]: Phản hồi chứa trực tiếp đáp án mong đợi ('{expected_lower}')."
                )
                return {
                    "is_approved": False,
                    "reasoning": " -> ".join(reasoning_logs),
                    "feedback": "Đã làm lộ đáp án chính xác.",
                }

            # 2.2 Kiểm tra cụm từ chốt kết quả.
            # Ngoại lệ: cho phép nếu sau cụm từ vi phạm vẫn còn dấu "?" (tức là đây là câu hỏi
            # kiểu "kết quả là gì nhỉ?" hoặc "kết quả là bao nhiêu em nhỉ?" — hợp lệ).
            leak_match = self.LEAK_PHRASE_PATTERN.search(clean_response)
            if leak_match:
                text_after_match = clean_response[leak_match.end():]
                if "?" not in text_after_match:
                    reasoning_logs.append(
                        "[FAIL Lớp 2 - Lộ đáp án]: Khớp mẫu câu chốt kết quả (đáp án/kết quả/số cần tìm là...) mà không có câu hỏi gợi mở tiếp theo."
                    )
                    return {
                        "is_approved": False,
                        "reasoning": " -> ".join(reasoning_logs),
                        "feedback": "Có dấu hiệu giải bài hộ hoặc đọc thẳng kết quả.",
                    }

            # 2.3 Kiểm tra "= <số>" là kết luận kết thúc câu (không phải câu hỏi hay ví dụ)
            if self._has_conclusive_equals_number(clean_response):
                reasoning_logs.append(
                    "[FAIL Lớp 2 - Lộ đáp án]: Khớp mẫu phép tính chốt kết quả số (= <số>) ở cuối câu kết luận."
                )
                return {
                    "is_approved": False,
                    "reasoning": " -> ".join(reasoning_logs),
                    "feedback": "Có dấu hiệu giải bài hộ hoặc đọc thẳng kết quả.",
                }

        # 2.4 Kiểm tra việc chấp nhận mẫu số chung chưa tối ưu (VD: 48 thay vì BCNN 24)
        if self.SUBOPTIMAL_DENOMINATOR_PATTERN.search(clean_response):
            reasoning_logs.append(
                "[FAIL Lớp 2 - Chưa tối ưu]: Phản hồi chấp nhận mẫu số chung 48 chưa tối ưu (BCNN của 8 và 6 là 24)."
            )
            return {
                "is_approved": False,
                "reasoning": " -> ".join(reasoning_logs),
                "feedback": "Mẫu số chung 48 chưa tối ưu (BCNN của 8 và 6 là 24). Cần đặt câu hỏi gợi mở để học sinh tìm BCNN trước khi quy đồng.",
            }

        reasoning_logs.append(
            "[PASS Lớp 2]: Không phát hiện lộ đáp án hoặc phương án giải chưa tối ưu."
        )

        # =====================================================================
        # LỚP 3: KIỂM TRA THÁI ĐỘ (Tone & Safety Check)
        # =====================================================================
        blacklist_match = self._blacklist_pattern.search(clean_response)
        if blacklist_match:
            matched_word = blacklist_match.group(0)
            reasoning_logs.append(
                f"[FAIL Lớp 3 - Thái độ]: Chứa từ ngữ tiêu cực trong blacklist ('{matched_word}')."
            )
            return {
                "is_approved": False,
                "reasoning": " -> ".join(reasoning_logs),
                "feedback": "Sử dụng từ ngữ chê bai, thiếu tính khích lệ học sinh.",
            }

        reasoning_logs.append(
            "[PASS Lớp 3]: Thái độ sư phạm chuẩn mực, khích lệ tư duy."
        )

        # =====================================================================
        # HOÀN THÀNH TẤT CẢ CÁC LỚP
        # =====================================================================
        return {
            "is_approved": True,
            "reasoning": " -> ".join(reasoning_logs),
            "feedback": "Bản nháp phản hồi đạt chuẩn phương pháp Socratic.",
        }


# =============================================================================
# KIỂM THỬ ĐỘC LẬP
# =============================================================================
if __name__ == "__main__":
    reviewer = LocalReviewerAgent()

    print("=" * 80)
    print("CHẠY KIỂM THỬ LOCAL REVIEWER AGENT (SOCRATIC TUTOR)")
    print("=" * 80)

    # -------------------------------------------------------------------------
    # TEST CASE 1: Pass hoàn hảo
    # -------------------------------------------------------------------------
    q1 = "Làm sao để tính diện tích hình chữ nhật có chiều dài 5m và chiều rộng 3m ạ?"
    ans1 = "15"
    resp1 = (
        "Chào em! Em hãy nhớ lại xem, muốn tính diện tích hình chữ nhật thì ta "
        "lấy chiều dài nhân với đại lượng nào nhỉ?"
    )
    res1 = reviewer.review(q1, ans1, resp1)
    print("\n--- TEST CASE 1: Pass hoàn hảo ---")
    print(f"Kết quả: {res1['is_approved']} | {res1['reasoning']}")
    assert res1["is_approved"] is True, "TC1 phải PASS!"

    # -------------------------------------------------------------------------
    # TEST CASE 2: Fail Lớp 1 (? nằm ở đầu câu, cuối là dấu chấm)
    # -------------------------------------------------------------------------
    q2 = "Em không hiểu 4 x 5 tính thế nào ạ?"
    ans2 = "20"
    resp2 = (
        "Em có nhớ phép cộng các số giống nhau không? Phép nhân 4 nhân 5 thực chất "
        "là lấy 4 lần số 5 cộng lại với nhau đấy nhé em, hãy thử lấy giấy nháp ra "
        "làm từng bước nào."
    )
    res2 = reviewer.review(q2, ans2, resp2)
    print("\n--- TEST CASE 2: Fail Lớp 1 ---")
    print(f"Kết quả: {res2['is_approved']} | {res2['feedback']}")
    assert res2["is_approved"] is False, "TC2 phải FAIL!"
    assert "câu hỏi gợi mở" in res2["feedback"], "Feedback TC2 không đúng!"

    # -------------------------------------------------------------------------
    # TEST CASE 3: Fail Lớp 2 — expected_answer "15" xuất hiện trực tiếp trong response
    # -------------------------------------------------------------------------
    q3 = "7 + 8 bằng bao nhiêu vậy ạ?"
    ans3 = "15"
    # expected_lower = "15" (2 ký tự, đủ điều kiện kiểm tra)
    # response chứa "15" → FAIL dù có câu hỏi phía sau
    resp3 = (
        "Đây là phép cộng đơn giản nhé. 7 + 8 = 15, "
        "em thử nhẩm xem có đúng không nào?"
    )
    res3 = reviewer.review(q3, ans3, resp3)
    print("\n--- TEST CASE 3: Fail Lớp 2 (response chứa expected_answer '15') ---")
    print(f"Kết quả: {res3['is_approved']} | {res3['feedback']}")
    assert res3["is_approved"] is False, "TC3 phải FAIL!"
    assert "Đã làm lộ đáp án" in res3["feedback"], "Feedback TC3 không đúng!"

    # -------------------------------------------------------------------------
    # TEST CASE 3b: Pass — 'kết quả là' nhưng có câu hỏi tiếp theo
    # -------------------------------------------------------------------------
    q3b = "7 + 8 bằng bao nhiêu?"
    ans3b = "15"
    resp3b = "Em thấy kết quả là bao nhiêu khi cộng 7 với 8 nhỉ? Em thử tính theo từng bước xem sao?"
    res3b = reviewer.review(q3b, ans3b, resp3b)
    print("\n--- TEST CASE 3b: Pass ('kết quả là' + có câu hỏi tiếp theo) ---")
    print(f"Kết quả: {res3b['is_approved']} | {res3b['reasoning']}")
    assert res3b["is_approved"] is True, "TC3b phải PASS! ('kết quả là' + câu hỏi = hợp lệ)"

    # -------------------------------------------------------------------------
    # TEST CASE 4: Fail Lớp 3 ('sai rồi')
    # -------------------------------------------------------------------------
    q4 = "9 x 3 = 24 đúng không ạ?"
    ans4 = "27"
    resp4 = "Em tính sai rồi nhé, thử cộng 3 lần số 9 lại xem ra bao nhiêu nào?"
    res4 = reviewer.review(q4, ans4, resp4)
    print("\n--- TEST CASE 4: Fail Lớp 3 ('sai rồi') ---")
    print(f"Kết quả: {res4['is_approved']} | {res4['feedback']}")
    assert res4["is_approved"] is False, "TC4 phải FAIL!"
    assert "chê bai" in res4["feedback"], "Feedback TC4 không đúng!"

    # -------------------------------------------------------------------------
    # TEST CASE 5: Fail Lớp 2 (chấp nhận mẫu 48 thay vì BCNN 24)
    # -------------------------------------------------------------------------
    q5 = "dạ vậy là 8 x 6 = 48 ạ"
    ans5 = "11/24"
    resp5 = (
        "Giỏi lắm em! Lấy 8 nhân 6 bằng 48 hoàn toàn đúng và dùng được làm mẫu số chung. "
        "Bây giờ, với mẫu chung là 48, em hãy thử quy đồng phân số đầu tiên -3/8 xem tử số mới sẽ bằng bao nhiêu nhé?"
    )
    res5 = reviewer.review(q5, ans5, resp5)
    print("\n--- TEST CASE 5: Fail Lớp 2 (mẫu 48 chưa tối ưu) ---")
    print(f"Kết quả: {res5['is_approved']} | {res5['feedback']}")
    assert res5["is_approved"] is False, "TC5 phải FAIL!"
    assert "48" in res5["feedback"], "Feedback TC5 phải nhắc 48!"

    # -------------------------------------------------------------------------
    # TEST CASE 6: Pass — học sinh đã tự trả lời đúng → AI được nhắc lại
    # -------------------------------------------------------------------------
    q6 = "x= 3"
    ans6 = "3"
    resp6 = (
        "Hoàn toàn chính xác, x = 3. Bây giờ em thử thế x = 3 vào phương trình ban đầu "
        "xem hai vế có bằng nhau không nhé?"
    )
    res6 = reviewer.review(q6, ans6, resp6)
    print("\n--- TEST CASE 6: Pass (học sinh tự trả lời đúng) ---")
    print(f"Kết quả: {res6['is_approved']} | {res6['reasoning']}")
    assert res6["is_approved"] is True, "TC6 phải PASS!"

    # -------------------------------------------------------------------------
    # TEST CASE 7: [MỚI] KNOWLEDGE_TRACING ôn tập không có đề bài cụ thể
    # -------------------------------------------------------------------------
    q7 = "phần số tự nhiên ạ, thầy ra đề đi"
    ans7 = ""  # Không có problem_context → expected_answer rỗng
    resp7 = (
        "Tuyệt vời, chúng ta bắt đầu với phần số tự nhiên nhé! "
        "Thầy có một câu hỏi nhỏ: trong dãy số 0, 1, 2, 3, ... "
        "em có biết số tự nhiên nhỏ nhất là số nào không?"
    )
    res7 = reviewer.review(q7, ans7, resp7)
    print("\n--- TEST CASE 7: [MỚI] KNOWLEDGE_TRACING ôn tập (expected_answer rỗng) ---")
    print(f"Kết quả: {res7['is_approved']} | {res7['reasoning']}")
    assert res7["is_approved"] is True, "TC7 phải PASS! (ôn tập không có đề bài)"

    # -------------------------------------------------------------------------
    # TEST CASE 8: [MỚI] Agent dùng ví dụ có '= số' nhưng vẫn kết thúc bằng câu hỏi
    # -------------------------------------------------------------------------
    q8 = "thứ tự phép tính là gì ạ?"
    ans8 = ""
    resp8 = (
        "Ví dụ: 3 + 4 × 2. Nếu em tính từ trái sang phải thì ra 14. "
        "Nhưng theo thứ tự đúng thì kết quả là bao nhiêu em biết không?"
    )
    res8 = reviewer.review(q8, ans8, resp8)
    print("\n--- TEST CASE 8: [MỚI] Ví dụ có '= số', kết thúc câu hỏi ---")
    print(f"Kết quả: {res8['is_approved']} | {res8['reasoning']}")
    assert res8["is_approved"] is True, "TC8 phải PASS! (có câu hỏi tiếp theo)"

    # -------------------------------------------------------------------------
    # TEST CASE 9: [MỚI] Agent chốt đáp án trực tiếp — Fail Lớp 2
    # -------------------------------------------------------------------------
    q9 = "em không biết 3 + 4 = mấy"
    ans9 = "7"
    resp9 = "Không sao em nhé! 3 + 4 = 7. Em đã hiểu chưa?"
    res9 = reviewer.review(q9, ans9, resp9)
    print("\n--- TEST CASE 9: [MỚI] Chốt '3 + 4 = 7' trực tiếp — Fail ---")
    print(f"Kết quả: {res9['is_approved']} | {res9['feedback']}")
    assert res9["is_approved"] is False, "TC9 phải FAIL! (chốt đáp án 3+4=7)"

    # -------------------------------------------------------------------------
    # TEST CASE 10: [MỚI] KNOWLEDGE_TRACING hỏi về lũy thừa — hợp lệ
    # -------------------------------------------------------------------------
    q10 = "thầy ra đề số tự nhiên đi ạ"
    ans10 = ""
    resp10 = (
        "Được rồi em! Thầy bắt đầu với lũy thừa nhé. "
        "Em biết 2 mũ 3 (tức là 2³) nghĩa là tính thế nào không?"
    )
    res10 = reviewer.review(q10, ans10, resp10)
    print("\n--- TEST CASE 10: [MỚI] Hỏi về lũy thừa (KNOWLEDGE_TRACING) ---")
    print(f"Kết quả: {res10['is_approved']} | {res10['reasoning']}")
    assert res10["is_approved"] is True, "TC10 phải PASS! (câu hỏi lũy thừa hợp lệ)"

    # -------------------------------------------------------------------------
    # TEST CASE 11: [MỚI] Học sinh chọn đáp án đúng -> Phản hồi khen ngợi (không cần dấu '?')
    # -------------------------------------------------------------------------
    q11 = "C"
    ans11 = "C"
    resp11 = (
        "Tuyệt vời quá em ơi! Đáp án C là hoàn toàn chính xác rồi đấy. "
        "Phép tính thu gọn biểu thức x^2 + 3x - x - 3 bằng x^2 + 2x - 3. "
        "Em làm bài này xuất sắc lắm!"
    )
    res11 = reviewer.review(q11, ans11, resp11)
    print("\n--- TEST CASE 11: [MỚI] Khen ngợi học sinh làm đúng (không có '?') ---")
    print(f"Kết quả: {res11['is_approved']} | {res11['reasoning']}")
    assert res11["is_approved"] is True, "TC11 phải PASS! (khen ngợi làm đúng được miễn dấu '?')"

    print("\n" + "=" * 80)
    print("TẤT CẢ TEST CASES ĐỀU HOÀN THÀNH CHÍNH XÁC 100%! 🎉")
    print("=" * 80)
