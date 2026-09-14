# Giao Thức Đầu Vào & Đầu Ra (Input/Output) Các Agent v4.2

Tài liệu này mô tả chi tiết "Hợp đồng" (Contract) đầu vào và đầu ra giữa các khối Agent trong kiến trúc SocraticKid v4.2. Hệ thống sử dụng JSON chuẩn để giao tiếp giữa các thành phần.

---

## 1. Orchestrator Agent (Pillar 1-2-3)

Orchestrator đóng vai trò là "Tổng đài viên", nhận tin nhắn của học sinh và quyết định chuyên gia (Specialized Agent) nào sẽ xử lý.
Trong v4.2, Orchestrator được chạy cục bộ qua 3 Pillar. Nếu cả 3 Pillar (Structural, ML, State Machine) thất bại, hệ thống mặc định chọn **SCAFFOLDING**.

Trường hợp sử dụng LLM Orchestrator (Fallback hoặc luồng đặc biệt), đây là giao thức của nó:

### 📥 Đầu vào (Input)
- **Lịch sử hội thoại:** Danh sách các tin nhắn trước đó.
- **Tin nhắn mới nhất:** Câu nói/hỏi hiện tại của học sinh.
- **Bối cảnh bài toán:** Đề bài và đáp án đúng (ẩn với học sinh).

### 📤 Đầu ra (Output - JSON)
```json
{
  "routing_scratchpad": "<Chuỗi phân tích từng bước, so sánh đáp án của học sinh với đáp án chuẩn>",
  "selected_agent": "<KNOWLEDGE_TRACING | MISCONCEPTION | SCAFFOLDING | SAFETY>",
  "task_description": "<Mô tả nhiệm vụ cụ thể, định hướng cho Specialized Agent>"
}
```

### 💡 Ví dụ (Example)
**Học sinh:** "Dạ em quy đồng mẫu 3 và 4 bằng cách lấy 3 nhân 4 bằng 12 ạ."
**Orchestrator Output:**
```json
{
  "routing_scratchpad": "Học sinh nhân 3 và 4 để tìm mẫu số chung. 3 và 4 là hai số nguyên tố cùng nhau (ƯCLN = 1), BCNN(3,4) = 12. Học sinh làm đúng hướng, nhưng cần hỏi để học sinh hiểu khái niệm BCNN.",
  "selected_agent": "SCAFFOLDING",
  "task_description": "Học sinh đã tìm đúng mẫu chung là 12. Hãy khen ngợi và dẫn dắt để học sinh quy đồng các phân số với mẫu số này."
}
```

---

## 2. Specialized Agent (Ví dụ: Scaffolding, Misconception)

Specialized Agent (Chuyên gia) là cốt lõi tạo ra nội dung phản hồi cho học sinh theo phương pháp Socratic.

### 📥 Đầu vào (Input)
- **Vai trò (Agent Role):** (VD: SCAFFOLDING)
- **Task Description:** Nhận từ Orchestrator.
- **Lịch sử hội thoại & Tin nhắn mới nhất.**
- **Bối cảnh bài toán:** Đề bài và đáp án đúng.
- **Lý do từ chối (Reject Reason):** (Nếu bị Reviewer đánh rớt ở vòng trước).

### 📤 Đầu ra (Output - JSON)
```json
{
  "internal_scratchpad": "<Chuỗi suy luận, giải toán nội bộ để đối chiếu với học sinh>",
  "draft_response": "<Câu trả lời nháp gửi cho học sinh, tiếng Việt, có dùng LaTeX $...$>",
  "knowledge_level_estimate": "<BEGINNER | INTERMEDIATE | ADVANCED>"
}
```

### 💡 Ví dụ (Example)
**Học sinh:** "Tiếp theo lấy tử số phân số 1 nhân với 4, mẫu cũng nhân 4 đúng không thầy?"
**Specialized Agent (SCAFFOLDING) Output:**
```json
{
  "internal_scratchpad": "Học sinh đã hiểu cách quy đồng, với mẫu chung 12, phân số đầu tiên mẫu là 3 thì phải nhân cả tử và mẫu với 4. Bước này hoàn toàn chính xác.",
  "draft_response": "Đúng rồi em! Mình phải nhân cả tử và mẫu với 4. Vậy phân số đầu tiên của em sẽ trở thành gì nào?",
  "knowledge_level_estimate": "INTERMEDIATE"
}
```

---

## 3. Reviewer Agent (Pillar 3 / Local Reviewer)

Reviewer Agent đóng vai trò là "Giám thị", duyệt lại câu trả lời nháp (draft_response) của Specialized Agent trước khi gửi cho học sinh để đảm bảo không vi phạm nguyên tắc sư phạm (như giải giùm, lộ đáp án).

### 📥 Đầu vào (Input)
- **Tin nhắn gốc của học sinh:** Để Reviewer hiểu ngữ cảnh.
- **Bản nháp (Draft Response):** Câu trả lời do Specialized Agent tạo.
- **Bối cảnh bài toán:** Đề bài và đáp án.

### 📤 Đầu ra (Output - JSON)
```json
{
  "decision": "<PASS | REJECT>",
  "confidence_score": <Số thập phân từ 0.0 đến 1.0>,
  "reject_reason": "<Mô tả chi tiết lỗi và cách sửa (Nếu PASS thì để rỗng hoặc null)>"
}
```

### 💡 Ví dụ (Example)

**Trường hợp 1: PASS (Chấp nhận bản nháp)**
**Draft Response:** "Đúng rồi em! Mình phải nhân cả tử và mẫu với 4. Vậy phân số đầu tiên của em sẽ trở thành gì nào?"
**Reviewer Output:**
```json
{
  "decision": "PASS",
  "confidence_score": 0.95,
  "reject_reason": null
}
```

**Trường hợp 2: REJECT (Từ chối vì giải giùm/lộ đáp án)**
**Draft Response:** "Đúng rồi, tử nhân 4, mẫu nhân 4 thì ta sẽ được phân số mới là 8/12 em nhé."
**Reviewer Output:**
```json
{
  "decision": "REJECT",
  "confidence_score": 0.20,
  "reject_reason": "Bản nháp vi phạm lỗi NGHIÊM TRỌNG: Lộ đáp án trung gian (đã tính sẵn ra 8/12 thay học sinh). Cần sửa lại: Chỉ xác nhận cách nhân là đúng và hỏi học sinh kết quả bằng bao nhiêu."
}
```
