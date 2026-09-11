# Hướng dẫn chi tiết: US 2.3 - Xây dựng AI Bộ não điều phối (Orchestrator)

## Mục tiêu
Xây dựng một AI Điều phối để phân loại và điều hướng chính xác câu hỏi của người dùng đến đúng Agent xử lý.

## Hướng dẫn chi tiết từng Task

### 1. [A] Cấu trúc lại để đầu ra của AI bắt buộc phải là JSON cho dễ đọc.
- **Bước 1:** Cập nhật lại config gọi Gemini API (sử dụng thuộc tính `response_mime_type="application/json"`).
- **Bước 2:** Nếu cần, định nghĩa schema (Pydantic model) để ép Gemini trả về cấu trúc chính xác.
- **Tiêu chí hoàn thành (DoD):** Mã nguồn có config ép Gemini trả JSON, không bao giờ bị dính format markdown lộn xộn (như ```json...).

### 2. [C] Viết hướng dẫn (Prompt) dặn dò con AI điều phối nhiệm vụ của nó.
- **Bước 1:** Viết System Prompt xác định vai trò: "Bạn là hệ thống Điều phối (Router). Nhiệm vụ của bạn là phân loại tin nhắn...".
- **Bước 2:** Cung cấp định nghĩa rõ ràng về từng loại Agent (Gia sư, Báo lỗi, Lạc đề...).
- **Bước 3:** Yêu cầu output theo cấu trúc JSON quy định (VD: `{"agent": "TUTOR", "reason": "Hỏi bài toán"}`).
- **Tiêu chí hoàn thành (DoD):** Prompt được đưa vào biến hoặc file config rõ ràng. Test bằng Postman luôn trả về đúng JSON format mong muốn.

### 3. [A] Viết code backend gọi AI và ép nó nhả ra file JSON.
- **Bước 1:** Tạo service/module `orchestrator.py` trong dự án FastAPI.
- **Bước 2:** Tích hợp prompt từ [C] vào lệnh gọi Gemini API.
- **Bước 3:** Dùng `json.loads()` hoặc Pydantic để parse kết quả text từ AI thành Object JSON. Xử lý lỗi nếu AI trả sai format.
- **Tiêu chí hoàn thành (DoD):** Hàm Python gọi AI trả về dict/object JSON thành công. Có block `try...except` xử lý trường hợp AI trả về text hỏng.

### 4. [A] Làm cái luồng điều hướng: AI phán câu này của Agent nào thì quăng câu đó qua Agent đó.
- **Bước 1:** Viết hàm điều phối chính (Router function).
- **Bước 2:** Sử dụng lệnh `match...case` hoặc `if...elif` kiểm tra giá trị `agent` từ JSON trả về.
- **Bước 3:** Gọi hàm của Agent tương ứng và trả về kết quả tiếp theo.
- **Tiêu chí hoàn thành (DoD):** Logic điều phối hoạt động chính xác. Log terminal báo rõ việc chuyển tiếp đến Agent nào.

### 5. [C] Viết kịch bản cho Agent Bảo Vệ: list các từ khóa cấm, các câu chửi thề phổ biến.
- **Bước 1:** Tạo file `bad_words.txt` hoặc cấu hình mảng trong code.
- **Bước 2:** Điền danh sách các từ lóng, chửi thề, tục tĩu (cần cẩn thận để không bị block bởi repo policy).
- **Bước 3:** Có thể viết thêm prompt cho Agent Bảo vệ nâng cao (nếu dùng AI để quét).
- **Tiêu chí hoàn thành (DoD):** Danh sách từ cấm cover được những tình huống phổ biến (tối thiểu 30-50 từ/cụm từ).

### 6. [C] Code logic cho Agent Bảo Vệ: quét tin nhắn trước rồi mới cho vào trong.
- **Bước 1:** Viết một hàm `content_filter(text)` nhận vào tin nhắn người dùng.
- **Bước 2:** So khớp tin nhắn với danh sách từ cấm (dùng Regex hoặc hàm `in`).
- **Bước 3:** Chặn tin nhắn và trả về lỗi nếu phát hiện vi phạm trước khi gọi đến AI Điều phối.
- **Tiêu chí hoàn thành (DoD):** Khi nhập câu có chứa từ cấm, API trả về mã lỗi (VD 400) ngay lập tức (thời gian phản hồi < 100ms).

### 7. [D] Tạo bảng lưu vết trong DB để xem con Điều Phối nó quyết định thế nào.
- **Bước 1:** Mở cấu hình ORM (Prisma/SQLAlchemy).
- **Bước 2:** Tạo model bảng `OrchestratorLogs` (chứa user_id, user_message, routed_agent, reason, created_at).
- **Bước 3:** Chạy migration cập nhật database.
- **Tiêu chí hoàn thành (DoD):** Table `OrchestratorLogs` được tạo thành công trong DB (Neon).

### 8. [A] Viết hàm lưu log mỗi lần nó chia việc xong.
- **Bước 1:** Trong service `orchestrator.py`, sau khi parse được JSON của AI Điều phối.
- **Bước 2:** Gọi hàm insert vào bảng `OrchestratorLogs` qua ORM.
- **Bước 3:** Đảm bảo việc lưu log là bất đồng bộ (async) để không làm chậm response.
- **Tiêu chí hoàn thành (DoD):** Mọi tin nhắn gửi qua luồng đều được insert một bản ghi vào bảng `OrchestratorLogs`.

### 9. [C] Test API trên Swagger với 20 câu hỏi xoáy đáp xoay (dùng kịch bản của B).
- **Bước 1:** Chạy server FastAPI local. Truy cập `/docs` (Swagger UI).
- **Bước 2:** Gọi API nhận tin nhắn lần lượt với 20 câu hỏi trong kịch bản.
- **Bước 3:** Kiểm tra xem kết quả điều hướng trả về có chính xác như mong đợi không. Ghi chú lỗi nếu phân loại sai.
- **Tiêu chí hoàn thành (DoD):** Độ phân loại chính xác khi test thủ công trên Swagger đạt trên 90%.

### 10. [D] Viết script test ngầm xem con Điều Phối chia việc đúng được bao nhiêu %.
- **Bước 1:** Viết một đoạn script Python nhỏ `eval_orchestrator.py`.
- **Bước 2:** Nạp danh sách 50 câu hỏi test (kèm đáp án agent chuẩn).
- **Bước 3:** Script chạy gọi API liên tục, so sánh kết quả thực tế với đáp án chuẩn và in ra tỷ lệ % độ chính xác.
- **Tiêu chí hoàn thành (DoD):** Script tự động chạy được, in ra báo cáo thống kê % độ chính xác phân luồng.

### 11. [D] Setup file docker-compose.yml để ae dev chạy thử database ở máy tính (Local) cho lẹ.
- **Bước 1:** Tạo file `docker-compose.yml` ở thư mục gốc.
- **Bước 2:** Định nghĩa service `postgres` với thông tin credentials mặc định (postgres/postgres).
- **Bước 3:** Viết tài liệu readme ngắn hướng dẫn anh em chạy `docker-compose up -d`.
- **Tiêu chí hoàn thành (DoD):** Thành viên trong team chỉ cần gõ `docker-compose up -d` là dựng được môi trường DB Local.

### 12. [D] Review PR: Đọc từng dòng code API của [A] và Prompt của [C], chạy thử Postman trước khi Approve & Merge.
- **Bước 1:** Mở PR, đọc code kỹ các luồng xử lý và prompt.
- **Bước 2:** Pull nhánh về local, chạy thử server, bắn vài request Postman kiểm tra thực tế.
- **Bước 3:** Nhấn Approve và Merge nếu mọi thứ đạt yêu cầu.
- **Tiêu chí hoàn thành (DoD):** Nhánh Orchestrator được review không lỗi, Merge an toàn vào nhánh chính.

## Tiêu chí chấp nhận (Acceptance Criteria)

- Bắn API `POST /api/orchestrator` bằng Postman kèm JWT Token, Backend trả về JSON phân loại đúng 1 trong 4 Agent (`KNOWLEDGE_TRACING`, `MISCONCEPTION`, `SCAFFOLDING`, `SAFETY`) kèm giải thích và mô tả nhiệm vụ.
- Định dạng JSON trả về chuẩn 100% theo Pydantic Schema (không bị lỗi vỡ markdown dạng ```json```).
- Gửi câu chửi thề, toxic hoặc lạc đề, hệ thống tự động nhận diện nhãn `SAFETY` và kích hoạt luồng nhắc nhở phù hợp lứa tuổi.
- Mỗi request gọi Orchestrator được tự động lưu log vào bảng `AgentInternalLog` (hoặc `OrchestratorLogs`) trong Database (kèm user_id, intent, thời gian phản hồi).
- Tỷ lệ phân loại chính xác của Orchestrator đạt trên 85% (dựa trên bộ 20 câu test chuẩn benchmark).
