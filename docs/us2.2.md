# Hướng dẫn chi tiết: US 2.2 - Nghiên cứu tổng quan luồng chạy của các con Agent

## Mục tiêu
Xác định rõ luồng chạy và dữ liệu đầu vào/ra của các Agent để cả team có chung một bức tranh tổng thể trước khi bắt đầu code.

## Hướng dẫn chi tiết từng Task

### 1. [C] Đóng vai học sinh: Liệt kê 20 kịch bản thực tế (chửi thề, lười biếng, hỏi lạc đề) làm đầu vào cho AI.
- **Bước 1:** Mở một file Google Sheets hoặc Markdown (tên `test_scenarios.md`).
- **Bước 2:** Suy nghĩ và nhập ít nhất 20 trường hợp học sinh có thể chat. Phân loại thành các nhóm:
  - Hỏi bài toán đúng chuyên môn (VD: Giải giùm em phương trình bậc 2).
  - Lười biếng, đòi giải hộ trực tiếp (VD: Cho em xin đáp án bài này đi).
  - Hỏi lạc đề (VD: Trái Đất cách Mặt Trời bao xa? Ai là tổng thống Mỹ?).
  - Chửi thề, xúc phạm, ngôn từ không phù hợp.
- **Bước 3:** Ở mỗi trường hợp, ghi rõ kỳ vọng Agent nào sẽ xử lý (Bảo vệ, Điều phối, Gia sư...).
- **Tiêu chí hoàn thành (DoD):** Có đủ 20 kịch bản, bao quát được cả 4 trường hợp (hỏi đúng, đòi giải hộ, lạc đề, chửi thề) và xác định rõ Agent phụ trách.

### 2. [C] Nghiên cứu: Đọc tài liệu Google Gemini (streaming, JSON format). Viết file `GEMINI_RESEARCH.md`.
- **Bước 1:** Tìm kiếm tài liệu "Google Gemini API documentation".
- **Bước 2:** Đọc kỹ phần `Structured Outputs` (JSON format) và `Streaming responses`.
- **Bước 3:** Viết tóm tắt các cú pháp, hạn chế, và code mẫu (Python) vào file `docs/GEMINI_RESEARCH.md`.
- **Tiêu chí hoàn thành (DoD):** File `GEMINI_RESEARCH.md` được tạo, chứa code mẫu Python chạy được và tóm tắt rõ về Structured Outputs.

### 3. [C] Chốt lại đầu vào/đầu ra (Input/Output JSON) giữa các con Agent để ráp code không bị lệch.
- **Bước 1:** Định nghĩa schema JSON đầu vào chung cho mọi API gọi Agent (VD: `{"user_id": "...", "messages": [{"role": "user", "content": "..."}]}`).
- **Bước 2:** Định nghĩa schema JSON đầu ra cho từng Agent (Điều phối, Gia sư, Giám thị). 
- **Bước 3:** Thống nhất định dạng và ghi chú rõ ràng các trường dữ liệu bắt buộc.
- **Tiêu chí hoàn thành (DoD):** Có cấu trúc JSON mẫu rõ ràng (không thiếu key bắt buộc) và được cả team đồng thuận.

### 4. [C] Viết 1 file tài liệu ngắn `AI_FLOW.md` chốt luồng để anh em nhìn vào đó mà code.
- **Bước 1:** Tạo file `docs/AI_FLOW.md`.
- **Bước 2:** Viết dạng gạch đầu dòng thứ tự các bước khi user gửi tin nhắn (Bảo vệ -> Điều phối -> Gia sư -> Giám thị -> Trả kết quả).
- **Bước 3:** Đính kèm JSON schema ở task 3 vào file này.
- **Tiêu chí hoàn thành (DoD):** File `AI_FLOW.md` giải thích rõ trình tự chạy của các Agent và đính kèm đủ JSON schema.

### 5. [A] Setup Postman Collection sẵn sàng với các biến môi trường để test API của AI.
- **Bước 1:** Mở Postman, tạo Workspace và Collection tên `SocraticKid AI API`.
- **Bước 2:** Tạo các Environment `Local` và `Production` chứa biến `BASE_URL`, `GEMINI_API_KEY`.
- **Bước 3:** Tạo các request template (cấu hình sẵn method POST, Headers, Body JSON) và lưu lại.
- **Tiêu chí hoàn thành (DoD):** Có file export của Postman Collection (hoặc share link) để các thành viên khác kéo về gọi API được ngay.

### 6. [A] Làm thử 1 cái script nhỏ gọi thử 1 con Gemini lên xem nó trả lời có đúng format không.
- **Bước 1:** Tạo 1 file Python nhỏ `test_gemini.py` ngoài luồng chính.
- **Bước 2:** Sử dụng SDK `google-genai` (hoặc REST API) gửi 1 prompt mẫu có yêu cầu trả về JSON.
- **Bước 3:** In kết quả ra terminal và kiểm tra xem có lấy được chuỗi JSON chuẩn xác không.
- **Tiêu chí hoàn thành (DoD):** Chạy script `test_gemini.py` không lỗi, in ra đúng chuỗi JSON có thể parse được bằng `json.loads()`.

### 7. [All] Cả team họp 30 phút rà lại cái sơ đồ luồng này do [D] chủ trì.
- **Bước 1:** Nhóm trưởng [D] set lịch họp (Google Meet hoặc Offline).
- **Bước 2:** [C] trình bày `AI_FLOW.md` và các kịch bản. [A] trình bày script test.
- **Bước 3:** Cả team thảo luận chốt luồng. Ghi nhận các điểm cần sửa đổi.
- **Tiêu chí hoàn thành (DoD):** Tất cả thành viên hiểu rõ luồng AI, không còn thắc mắc về định dạng JSON Input/Output.

### 8. [D] Vẽ sơ đồ kiến trúc hệ thống tổng thể (System Architecture) trên Draw.io cho oai.
- **Bước 1:** Mở Draw.io (hoặc công cụ tương tự).
- **Bước 2:** Vẽ các block chính: Frontend (Next.js), Backend (FastAPI), Database (Neon), AI (Gemini).
- **Bước 3:** Vẽ các mũi tên chỉ luồng đi của dữ liệu (Request/Response) kèm mô tả ngắn gọn trên mũi tên. Export ra ảnh PNG lưu vào `docs/architecture.png`.
- **Tiêu chí hoàn thành (DoD):** Có ảnh `architecture.png` đặt trong thư mục `docs`, thể hiện đúng các thành phần hiện tại.

### 9. [D] Review PR: Duyệt file AI_FLOW và các kịch bản của team, chốt kiến trúc hệ thống và Merge tài liệu.
- **Bước 1:** Kiểm tra Pull Request chứa các file `.md` và hình ảnh kiến trúc.
- **Bước 2:** Đọc qua và comment nếu có chỗ chưa thống nhất.
- **Bước 3:** Approve và Merge PR vào nhánh `main` hoặc `develop`.
- **Tiêu chí hoàn thành (DoD):** Toàn bộ tài liệu US 2.2 nằm gọn gàng trên nhánh chính (main/dev) mà không có conflict.

## Tiêu chí chấp nhận (Acceptance Criteria)

- Hoàn thành file `test_scenarios.md` với ít nhất 20 kịch bản bao quát các trường hợp.
- Có tài liệu nghiên cứu `GEMINI_RESEARCH.md` với ví dụ code chuẩn.
- Thống nhất và chốt được cấu trúc JSON Input/Output cho tất cả các Agent.
- File `AI_FLOW.md` và sơ đồ kiến trúc hệ thống (`architecture.png`) hoàn thiện, rõ ràng, được team duyệt.
- Script Postman và script test Python chạy thành công, gọi được Gemini API trả về JSON.
- Đội ngũ đã họp thông qua luồng chạy, mọi thắc mắc được giải quyết.
