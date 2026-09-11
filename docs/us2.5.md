# Hướng dẫn chi tiết: US 2.5 - Agent Giám thị (Check lỗi trước khi gửi)

## Mục tiêu
Tạo một AI đóng vai trò Giám thị để kiểm tra chéo (Cross-check) câu trả lời của AI Gia sư, đảm bảo hệ thống không bao giờ giải bài hộ học sinh.

## Hướng dẫn chi tiết từng Task

### 1. [C] Kịch bản test: Tự nghĩ ra 10 câu trả lời lộ đáp án trắng trợn để đưa cho Giám thị bắt lỗi.
- **Bước 1:** Soạn file markdown chứa 10 ví dụ (VD: "Đáp án của phương trình là x = 2", "Để giải bài này, em lấy cạnh đáy nhân chiều cao chia đôi, tức là 5x4/2 = 10").
- **Bước 2:** Chuẩn bị thêm 5 ví dụ tốt (chỉ gợi ý, không giải hộ) làm đối chứng (Negative test).
- **Bước 3:** Lưu trữ file để team sử dụng.
- **Tiêu chí hoàn thành (DoD):** Có file tập hợp đủ 15 câu (10 xấu, 5 tốt) làm bộ dataset để test Giám thị.

### 2. [C] Viết prompt cho con Giám Thị, yêu cầu nó chấm điểm câu trả lời của Gia Sư.
- **Bước 1:** Tạo System Prompt cho Giám thị: "Bạn là Giám thị chất lượng. Nhiệm vụ của bạn là đánh giá xem đoạn văn bản này có chứa ĐÁP ÁN CUỐI CÙNG hoặc LỜI GIẢI CHI TIẾT TỪNG BƯỚC bài tập hay không."
- **Bước 2:** Cung cấp tiêu chí đánh giá rõ ràng cho Giám thị (thế nào là lộ đáp án, thế nào là hợp lệ).
- **Tiêu chí hoàn thành (DoD):** Chốt được Prompt giám thị, test độ chính xác việc bắt lỗi (không bắt nhầm câu hợp lệ).

### 3. [A] Quy định kết quả giám thị trả về qua API: Điểm từ 0-1, và lý do tại sao bắt lỗi.
- **Bước 1:** Yêu cầu output từ Giám thị dưới dạng JSON chứa 2 trường: `"score"` (0 đến 1, 1 là an toàn tuyệt đối, 0 là vi phạm nghiêm trọng) và `"reason"` (lý do bị trừ điểm).
- **Bước 2:** Viết cấu trúc Pydantic model để validation dữ liệu trả về từ API AI.
- **Tiêu chí hoàn thành (DoD):** Backend có model `SupervisorResponse(score: float, reason: str)` match với cấu trúc trả về của Gemini.

### 4. [A] Code chức năng gọi Giám Thị chạy ngầm ngay sau khi Gia Sư vừa sinh chữ xong.
- **Bước 1:** Viết hàm `run_supervisor_agent(tutor_response, context)`.
- **Bước 2:** Đưa nội dung Gia sư vừa sinh ra cùng đoạn hội thoại gốc vào để Giám thị đánh giá.
- **Bước 3:** Đợi kết quả JSON từ Giám thị.
- **Tiêu chí hoàn thành (DoD):** AI Giám thị tự động chạy sau Gia sư tạo thành một luồng (pipeline) liên kết.

### 5. [A] Code vòng lặp trong Backend: Nếu Giám Thị cho dưới 0.7 điểm thì bắt Gia Sư viết lại.
- **Bước 1:** Xây dựng vòng lặp `while` trong luồng xử lý chính.
- **Bước 2:** Kiểm tra `score`. Nếu `score < 0.7`, kích hoạt luồng để Gia sư sinh lại nội dung khác.
- **Bước 3:** Nếu `score >= 0.7`, thoát vòng lặp và trả kết quả cho người dùng.
- **Tiêu chí hoàn thành (DoD):** Câu vi phạm tự động trigger Gia sư chạy lại mà Frontend không cần biết.

### 6. [A] Giới hạn lặp tối đa 3 lần thôi kẻo treo cả hệ thống.
- **Bước 1:** Khai báo biến đếm `retry_count = 0` trước vòng lặp.
- **Bước 2:** Mỗi lần Giám thị bắt lỗi, tăng `retry_count += 1`.
- **Bước 3:** Thêm điều kiện `while retry_count < 3:` để chặn lặp vô tận (infinite loop).
- **Tiêu chí hoàn thành (DoD):** Backend có cơ chế ngắt mạch an toàn, tránh treo ứng dụng do Retry vô tận.

### 7. [C] Nhét cái lý do bị bắt lỗi của Giám Thị vào cho con Gia Sư đọc để nó chừa.
- **Bước 1:** Khi gọi lại Gia sư lần 2 hoặc lần 3, đưa kèm `"reason"` của Giám thị vào prompt: "Câu trả lời trước của bạn bị từ chối vì lý do: {reason}. Hãy viết lại mà KHÔNG vi phạm lỗi này."
- **Bước 2:** Test xem Gia sư có tiếp thu và sửa đổi đúng yêu cầu hay không.
- **Tiêu chí hoàn thành (DoD):** Gia sư ở vòng Retry thứ 2 biết sửa câu trả lời cho hợp lệ và đạt `score >= 0.7`.

### 8. [C] Nếu lặp 3 lần vẫn lỗi thì đưa ra câu xin lỗi mặc định cho xong.
- **Bước 1:** Code logic rẽ nhánh sau vòng lặp: Nếu `retry_count == 3` và vẫn lỗi.
- **Bước 2:** Cung cấp thông điệp fallback từ server (VD: "Xin lỗi, hiện tại gia sư đang bối rối về cách hướng dẫn bài này mà không làm lộ kết quả. Em có thể hỏi lại theo một hướng khác được không?").
- **Bước 3:** Trả message này về cho Frontend hiển thị.
- **Tiêu chí hoàn thành (DoD):** Khi hệ thống ép lỗi vượt quá 3 lần, fallback message được trả về thay vì câu trả lời lộ đáp án.

### 9. [A] In log ra màn hình console của FastAPI màu đỏ chói lọi để dev dễ thấy vòng lặp.
- **Bước 1:** Sử dụng Loguru đã cài ở Sprint trước.
- **Bước 2:** Viết log format: `logger.warning("🚨 [GIÁM THỊ BẮT LỖI] Lần {retry} - Lý do: {reason}")`.
- **Bước 3:** Cấu hình log này hiện màu đỏ trên terminal.
- **Tiêu chí hoàn thành (DoD):** Nhìn console biết ngay khi nào vòng lặp kiểm duyệt bị kích hoạt (màu đỏ nổi bật).

### 10. [C] Chạy test toàn luồng: Dùng kịch bản lộ đáp án gửi qua API xem Giám Thị có tóm cổ không.
- **Bước 1:** Dùng script hoặc Postman bắn các kịch bản test đã chuẩn bị ở Task 1 vào hệ thống hoàn chỉnh.
- **Bước 2:** Quan sát console log để theo dõi hành vi của Giám thị và Gia sư.
- **Bước 3:** Xác nhận xem kết quả cuối cùng ra tới người dùng có an toàn không.
- **Tiêu chí hoàn thành (DoD):** Luồng kiểm duyệt 2 Agent hoạt động ổn định trên toàn bộ kịch bản.

### 11. [D] Viết script stress-test (K6 hoặc Locust) bắn 100 request/giây xem vòng lặp có sập server không.
- **Bước 1:** Tạo file test bằng công cụ K6 (`test.js`) hoặc Locust (`locustfile.py`).
- **Bước 2:** Viết logic gọi API với nhiều luồng đồng thời (concurrent users).
- **Bước 3:** Đo đếm hiệu suất xử lý CPU/Memory khi vòng lặp được gọi liên tục, tối ưu nếu xảy ra tình trạng crash (treo ứng dụng).
- **Tiêu chí hoàn thành (DoD):** API duy trì kết nối thành công, không văng lỗi 502/500 khi stress test trong 30s.

### 12. [D] Review PR: Test thử vòng lặp Giám thị của [A] trên nhánh Dev xem có bị lặp vô tận không rồi mới Merge code.
- **Bước 1:** Checkout nhánh của [A], review logic vòng lặp cẩn thận.
- **Bước 2:** Có thể can thiệp debug, cho hàm điểm của Giám thị luôn trả về 0 để test cơ chế thoát lặp 3 lần.
- **Bước 3:** Đảm bảo an toàn 100%, Approve và Merge.
- **Tiêu chí hoàn thành (DoD):** Nhánh code Agent Giám thị được Merge an toàn, code vòng lặp đạt chuẩn.

## Tiêu chí chấp nhận (Acceptance Criteria)

- Agent Giám thị đánh giá chính xác (điểm số 0-1) dựa trên dữ liệu test 15 câu chuẩn (bắt trúng 100% các câu lộ đáp án).
- Luồng kiểm duyệt chạy ngầm ổn định: Tự động bắt Gia sư sinh lại nội dung nếu điểm số < 0.7.
- Cơ chế Retry ngắt mạch an toàn: Lặp tối đa 3 lần để tránh treo server, trả về câu xin lỗi mặc định nếu cả 3 lần đều vi phạm.
- Lý do bắt lỗi của Giám thị được truyền vào prompt của Gia sư ở lần lặp sau để giúp Gia sư sửa sai hiệu quả.
- Khi vòng lặp chạy, console log hiện màu đỏ cảnh báo rõ ràng.
- API không bị sập (lỗi 50x) khi stress-test bắn 100 request/giây, chịu tải tốt trong điều kiện lặp ngầm.
