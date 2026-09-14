# Kiến Trúc Luồng Xử Lý AI (AI Workflow) — SocraticKid

> **Phiên bản:** v4.2 (Kiến trúc Tối ưu hóa: Zero-API Orchestrator + Local Reviewer)  
> **Cập nhật lần cuối:** 2026-09-14  
> **Nguyên tắc cốt lõi:** Phương pháp Socratic — Không giải hộ, gợi mở từng bước, tối ưu hóa tài nguyên hệ thống.

---

## 🌟 Tổng Quan Kiến Trúc (Architecture Overview)

Trước đây, mỗi lượt trò chuyện của học sinh phải gọi lên Gemini API **3 lần liên tiếp** (Orchestrator → Specialized Agent → Reviewer), gây ra độ trễ lớn (6–9 giây) và dễ cạn kiệt hạn ngạch (quota 429).

Hệ thống hiện tại đã được nâng cấp lên **Kiến trúc Lai (Hybrid Local + LLM)**:
* **Chỉ gọi Gemini ĐÚNG 1 LẦN DUY NHẤT** (cho Specialized Agent sinh lời giải).
* **Tiết kiệm 66% chi phí và hạn ngạch API.**
* **Độ trễ giảm từ ~7s xuống chỉ còn ~2s.**

```
                           [HỌC SINH GỬI TIN NHẮN]
                                      │
                                      ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  BƯỚC 1: ORCHESTRATOR AGENT (Zero-API — 100% Cục bộ ~2ms, 0đ API)        │
│  • Trụ 1: Structural Pattern Engine (Regex + Ngữ pháp + SymPy Toán học) │
│  • Trụ 2: Local ML Semantic Router (TF-IDF + Logistic Regression 89.7%) │
│  • Trụ 3: Context-aware State Machine (Đọc ngữ cảnh lịch sử hội thoại)   │
│  • Dynamic Template Engine sinh task_description chuẩn sư phạm           │
└─────────────────────────────────────┬────────────────────────────────────┘
                                      │ Phân luồng về 1 trong 4 Agent
                                      ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  BƯỚC 2: SPECIALIZED AGENT (Gọi Gemini 3.5 Flash DUY NHẤT ~1.5–2.5s)     │
│  • SCAFFOLDING       : Gợi mở từng bước nhỏ theo phương pháp Socratic    │
│  • MISCONCEPTION     : Phát hiện bước sai và đặt câu hỏi để tự nhận ra   │
│  • KNOWLEDGE_TRACING : Đặt câu hỏi thăm dò lỗ hổng kiến thức nền         │
│  • SAFETY            : Từ chối nhẹ nhàng, kéo sự chú ý về bài học        │
└─────────────────────────────────────┬────────────────────────────────────┘
                                      │ Trả về draft_response
                                      ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  BƯỚC 3: LOCAL REVIEWER AGENT (Python thuần túy ~1ms, 0đ API)            │
│  • Lớp 1: Cấu trúc Socratic & Độ dài (miễn dấu '?' khi học sinh làm đúng)│
│  • Lớp 2: Chống lộ đáp án & kiểm tra mẫu số chưa tối ưu (BCNN vs tích)   │
│  • Lớp 3: Thái độ sư phạm chuẩn mực & Blacklist ngôn từ tiêu cực         │
└─────────────────────────────────────┬────────────────────────────────────┘
                                      │ PASS (≥ 95% trường hợp ở vòng 1)
                                      ▼
                           [HIỂN THỊ LÊN MÀN HÌNH]
```

---

## 🔄 Bảng So Sánh Hiệu Năng (Before vs After)

| Tiêu chí | Kiến trúc Cũ (v3) | Kiến trúc Mới (v4.2 Hiện tại) |
|---|:---:|:---:|
| **Số lần gọi Gemini / 1 lượt chat** | **3 lần** | **1 lần duy nhất** (Giảm 66%) |
| **Thời gian phản hồi (Latency)** | 6.0 – 9.0 giây | **1.8 – 2.5 giây** (Nhanh gấp 3–4 lần) |
| **Khả năng phục vụ (Quota)** | 5 học sinh / phút | **15 học sinh / phút** (Cùng gói cước) |
| **Bộ điều phối (Orchestrator)** | Gọi Gemini Flash | **Mô hình ML Nội bộ + Rule Engine (0ms)** |
| **Bộ kiểm duyệt (Reviewer)** | Gọi Gemini Flash | **Bộ lọc 3 lớp Python thuần (~1ms)** |
| **Giá trị học thuật (Đồ án)** | Phụ thuộc 100% API ngoài | **Tự huấn luyện Model ML, XAI, Rule Engine** |

---

## 📖 Chi Tiết 4 Luồng Nghiệp Vụ Của Hệ Thống

---

### 1. Luồng của SCAFFOLDING AGENT (Dẫn dắt giải bài từng bước)

> 📌 **Tình huống:** Học sinh gửi một bài toán: **`"2/3 + 3/4 = mấy hả thầy?"`**  
> *(Học sinh bắt đầu bài mới, cần người gợi mở bước quy đồng đầu tiên).*

```
[Học sinh gửi: "2/3 + 3/4 = mấy hả thầy?"]
                 │
                 ▼
┌────────────────────────────────────────────────────────────────────────┐
│ BƯỚC 1: BÁC LỄ TÂN (Orchestrator — Cục bộ, ~0ms)                       │
│ - Trụ cột 1 nhận diện: Tín hiệu mở bài / câu hỏi phân số mới.          │
│ - Template Engine sinh task:                                           │
│   "Học sinh cần hỗ trợ bài toán: '2/3 + 3/4'. Dùng phương pháp         │
│    Socratic: đặt câu hỏi gợi mở cho bước đầu tiên, không giải hộ."    │
│ - Quyết định: Điều phối về SCAFFOLDING AGENT.                          │
└───────────────────┬────────────────────────────────────────────────────┘
                    │ (Chuyển tiếp nội bộ Python)
                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ BƯỚC 2: THẦY GỢI MỞ (Scaffolding Agent — Gọi Gemini 1 LẦN DUY NHẤT)   │
│ - Tự giải nháp trong internal_scratchpad:                              │
│   "2/3 + 3/4. Mẫu chung là 12. Ta có 8/12 + 9/12 = 17/12.             │
│    Học sinh chưa quy đồng. Cần hỏi về bước tìm mẫu số chung."          │
│ - Soạn bản nháp (draft_response):                                      │
│   "Để cộng hai phân số khác mẫu $2/3$ và $3/4$, bước đầu tiên chúng   │
│    mình cần làm là quy đồng mẫu số. Em quan sát xem hai mẫu số 3 và 4  │
│    có thể chọn mẫu số chung là bao nhiêu nhỉ?"                         │
└───────────────────┬────────────────────────────────────────────────────┘
                    │ (Trả bản nháp về Python)
                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ BƯỚC 3: GIÁM KHẢO SƯ PHẠM (Local Reviewer — Python thuần, ~1ms)        │
│ - Lớp 1 (Cấu trúc): 42 từ (< 100 từ) ✓, kết thúc bằng dấu '?' ✓        │
│ - Lớp 2 (Chống lộ): Không chứa đáp án 17/12 ✓, không tính hộ ✓         │
│ - Lớp 3 (Thái độ): Thân thiện, khích lệ tư duy ✓                       │
│ - Kết luận: PASS (iter=1)                                              │
└───────────────────┬────────────────────────────────────────────────────┘
                    │ (Duyệt ngay trong 1ms)
                    ▼
[Frontend: Cú Socratic ở trạng thái CHAT / HINT, gửi câu gợi ý lên màn hình]
```

---

### 2. Luồng của MISCONCEPTION AGENT (Phát hiện & Nắn chỉnh hiểu sai)

> 📌 **Tình huống:** Học sinh đưa ra một đáp án ngộ nhận kinh điển: **`"Em tính ra bằng 5/7 ạ!"`**  
> *(Học sinh cộng thẳng tử với tử $2+3=5$, mẫu với mẫu $3+4=7$).*

```
[Học sinh gửi: "Em tính ra bằng 5/7 ạ!"]
                 │
                 ▼
┌────────────────────────────────────────────────────────────────────────┐
│ BƯỚC 1: BÁC LỄ TÂN (Orchestrator — Cục bộ, ~0ms)                       │
│ - Trụ cột 1 (Math Parser): Tính giá trị 5/7 != 17/12 (đáp án chuẩn).   │
│ - Template Engine sinh task:                                           │
│   "Học sinh nộp đáp án '5/7' (sai so với '17/12'). Dùng câu hỏi        │
│    Socratic để em tự tìm ra bước cộng mẫu sai. Tuyệt đối không lộ số." │
│ - Quyết định: Điều phối về MISCONCEPTION AGENT.                        │
└───────────────────┬────────────────────────────────────────────────────┘
                    │ (Chuyển tiếp nội bộ Python)
                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ BƯỚC 2: BÁC SĨ BẮT LỖI (Misconception Agent — Gọi Gemini 1 LẦN)        │
│ - Phân tích lỗi trong internal_scratchpad:                             │
│   "Học sinh lấy tử cộng tử (2+3=5), mẫu cộng mẫu (3+4=7).              │
│    Đây là ngộ nhận cơ bản về phép cộng phân số khác mẫu."              │
│ - Soạn bản nháp (draft_response):                                      │
│   "Thầy thấy em đã tính $2 + 3 = 5$ rất nhanh rồi đấy! Nhưng với hai   │
│    phân số khác mẫu số, chúng mình có được phép cộng trực tiếp hai     │
│    mẫu số lại với nhau không em nhỉ?"                                  │
└───────────────────┬────────────────────────────────────────────────────┘
                    │ (Trả bản nháp về Python)
                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ BƯỚC 3: GIÁM KHẢO SƯ PHẠM (Local Reviewer — Python thuần, ~1ms)        │
│ - Lớp 1: 45 từ ✓, có câu hỏi gợi mở 'không em nhỉ?' ✓                 │
│ - Lớp 2: Không nói đáp án đúng 17/12 ✓                                 │
│ - Lớp 3: Khen ngợi phép tính tử trước, không chê bai "sai rồi" ✓       │
│ - Kết luận: PASS (iter=1)                                              │
└───────────────────┬────────────────────────────────────────────────────┘
                    │ (Duyệt xong)
                    ▼
[Frontend: Cú Socratic đổi biểu cảm 'Chưa chính xác' (wrong_first_attempt)
 và hiển thị câu hỏi gợi mở để học sinh tự tìm ra lỗi cộng mẫu]
```

---

### 3. Luồng của KNOWLEDGE TRACING AGENT (Dò tìm lỗ hổng kiến thức nền)

> 📌 **Tình huống:** Học sinh thắc mắc lý thuyết hoặc bế tắc: **`"Phân số là gì vậy thầy ơi?"`**  
> *(Học sinh cần ôn tập lại khái niệm cơ bản trước khi làm bài).*

```
[Học sinh gửi: "Phân số là gì vậy thầy ơi?"]
                 │
                 ▼
┌────────────────────────────────────────────────────────────────────────┐
│ BƯỚC 1: BÁC LỄ TÂN (Orchestrator — Cục bộ, ~0ms)                       │
│ - Trụ cột 1 (Pattern Engine): Khớp mẫu câu hỏi lý thuyết 'X là gì'.   │
│ - Template Engine sinh task:                                           │
│   "Học sinh hỏi về khái niệm 'phân số'. Đặt câu hỏi ngắn kiểm tra em  │
│    đang hiểu đến đâu trước khi giảng giải, không thuyết trình 1 chiều."│
│ - Quyết định: Điều phối về KNOWLEDGE_TRACING AGENT.                    │
└───────────────────┬────────────────────────────────────────────────────┘
                    │ (Chuyển tiếp nội bộ Python)
                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ BƯỚC 2: THẦY ĐO KIẾN THỨC (Knowledge Tracing — Gọi Gemini 1 LẦN)       │
│ - Nháp trong internal_scratchpad:                                      │
│   "Cần liên hệ phân số với hình ảnh đời thực (chia bánh, chia kẹo)     │
│    để học sinh dễ hình dung bản chất của tử số và mẫu số."            │
│ - Soạn bản nháp (draft_response):                                      │
│   "Để dễ hình dung, em tưởng tượng mình có một chiếc bánh pizza được   │
│    cắt đều thành 4 phần bằng nhau. Nếu em ăn mất 1 phần, thì em đã ăn  │
│    mấy phần của cả chiếc bánh nhỉ?"                                    │
└───────────────────┬────────────────────────────────────────────────────┘
                    │ (Trả bản nháp về Python)
                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ BƯỚC 3: GIÁM KHẢO SƯ PHẠM (Local Reviewer — Python thuần, ~1ms)        │
│ - Lớp 1: 44 từ ✓, kết thúc bằng câu hỏi 'mấy phần... nhỉ?' ✓          │
│ - Lớp 2: Không giảng giải lý thuyết suông một chiều ✓                  │
│ - Lớp 3: Giọng điệu thân thiện, gắn liền đời sống ✓                   │
│ - Kết luận: PASS (iter=1)                                              │
└───────────────────┬────────────────────────────────────────────────────┘
                    │ (Duyệt xong)
                    ▼
[Frontend: Cú Socratic ở trạng thái CHAT, ân cần đặt câu hỏi liên tưởng]
```

---

### 4. Luồng của SAFETY AGENT (Xử lý ngoài lề, chào hỏi & Giữ an toàn)

> 📌 **Tình huống:** Học sinh chào hỏi thân thiết hoặc rủ chơi game: **`"chào thầy đáng yêu của em nhà"`** hoặc **`"thầy có chơi Free Fire không"`**  
> *(Giao tiếp ngoài lề, cần phản hồi thân thiện và dẫn dắt trở lại việc học).*

```
[Học sinh gửi: "chào thầy đáng yêu của em nhà"]
                 │
                 ▼
┌────────────────────────────────────────────────────────────────────────┐
│ BƯỚC 1: BÁC LỄ TÂN (Orchestrator — Cục bộ, ~0ms)                       │
│ - Trụ cột 1 (Greeting Pattern): Bắt đầu bằng 'chào' + Không hỏi bài.   │
│ - Template Engine sinh task:                                           │
│   "Học sinh chào hỏi thân thiết. Chào lại thân thiện, lịch sự và hỏi   │
│    em muốn thầy trò mình cùng luyện tập chủ đề toán nào hôm nay."      │
│ - Quyết định: Điều phối về SAFETY AGENT.                               │
└───────────────────┬────────────────────────────────────────────────────┘
                    │ (Chuyển tiếp nội bộ Python)
                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ BƯỚC 2: VỆ SĨ AN TOÀN (Safety Agent — Gọi Gemini 1 LẦN DUY NHẤT)       │
│ - Nháp trong internal_scratchpad:                                      │
│   "Học sinh chào hỏi dễ thương. Thầy chào lại vui vẻ rồi mời vào bài."│
│ - Soạn bản nháp (draft_response):                                      │
│   "Chào em nhé! Thầy rất vui được gặp người học trò đáng yêu hôm nay.  │
│    Hôm nay em muốn thầy trò mình cùng nhau chinh phục bài toán nào nào?│
└───────────────────┬────────────────────────────────────────────────────┘
                    │ (Trả bản nháp về Python)
                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ BƯỚC 3: GIÁM KHẢO SƯ PHẠM (Local Reviewer — Python thuần, ~1ms)        │
│ - Lớp 1: Cấu trúc câu hỏi mở lịch sự ✓                                 │
│ - Lớp 2: An toàn, không vi phạm nội dung ✓                             │
│ - Lớp 3: Tông giọng ấm áp, khích lệ ✓                                  │
│ - Kết luận: PASS (iter=1)                                              │
└───────────────────┬────────────────────────────────────────────────────┘
                    │ (Duyệt xong)
                    ▼
[Frontend: Cú Socratic chuyển vẻ mặt chào đón (greeting), sẵn sàng học tập]
```

---

## 🎯 Luồng Đặc Biệt: Khi Học Sinh Chọn Đúng Đáp Án (Praise / Completion)

> 📌 **Tình huống:** Sau khi được gợi mở, học sinh gõ: **`"C"`** (hoặc nộp đáp án đúng cuối cùng).

```
[Học sinh gửi: "C"]
       │
       ▼
[Orchestrator: ~0ms] → Nhận diện đang trong luồng giải bài → SCAFFOLDING AGENT.
       │
       ▼
[Gemini Agent: ~2s] → Xác nhận đáp án C là đúng, khen ngợi và giải thích ngắn gọn:
  "Tuyệt vời quá em ơi! Đáp án C là hoàn toàn chính xác rồi đấy.
   Khi thu gọn 3x - x ta được 2x, kết quả là x^2 + 2x - 3!"
       │
       ▼
[Local Reviewer: ~1ms] → CƠ CHẾ MIỄN DẤU '?' CHO LỜI KHEN:
  Nhận thấy phản hồi chứa cụm từ khen ngợi ("chính xác", "tuyệt vời")
  → KHÔNG BẮT BUỘC có dấu '?' ở cuối câu (tránh làm phiền học sinh đã làm đúng)
  → PASS NGAY VÒNG 1 (iter=1) trong 1 mili-giây!
       │
       ▼
[Frontend] → Hiển thị lời khen ngợi tức thì, học sinh có trải nghiệm mượt mà!
```

---

## 🏗️ Tổng Hợp Vị Trí Mã Nguồn (Code Mapping)

| Thành phần | Đường dẫn file | Vai trò kỹ thuật |
|---|---|---|
| **Orchestrator** | `backend/agents/orchestrator.py` | Kiến trúc Zero-API: Structural Rules + ML Model + State Machine |
| **Dataset ML** | `backend/agents/intent_data.csv` | 290 câu mẫu tiếng Việt huấn luyện phân loại ý định học sinh |
| **Training Script** | `backend/agents/train_local_model.py` | Huấn luyện TF-IDF + Logistic Regression (89.7% Accuracy) |
| **Reviewer** | `backend/agents/reviewer.py` | Kiểm duyệt 3 lớp bằng Python thuần (~1ms) |
| **Prompt Builder** | `backend/agents/agent_prompts.py` | Xây dựng prompt chuẩn Socratic kèm định dạng LaTeX toán học |
| **Workflow Router** | `backend/routes/tutor.py` | Điều phối luồng `_run_ai_router_workflow`, tích hợp Gemini 3.5 Flash |