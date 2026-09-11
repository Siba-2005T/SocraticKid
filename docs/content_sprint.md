# Kế Hoạch 7 Sprint Dự Án SocraticKid (Thực chiến Jira/Agile)

**Quy định anh em team:**
- Quy mô team: 4 mạng (Gắn tên là A, B, C, D để chia việc cho khối lượng ĐỀU NHAU).
  - **[A]**: **Trùm Backend** (Chuyên API, Auth, Logic Server).
  - **[B]**: **Trùm Frontend & Kịch bản UX** (Chuyên giao diện Next.js, CSS, và đóng vai học sinh nghĩ kịch bản để test hệ thống).
  - **[C]**: **Kỹ sư AI** (Chuyên viết Prompt, test luồng phản hồi hội thoại của Agent).
  - **[D]**: **Nhóm trưởng / DevOps / QA** (Chuyên quản lý Database, Deploy, Test E2E, Review code, và làm các Document nghiên cứu công nghệ mới).
- Thời gian: 1 Sprint = 2 tuần (14 ngày).
- Khối lượng: Chia sao cho A và C code mệt thì B và D sẽ lo nghĩ kịch bản, làm tài liệu nghiên cứu, test chéo. Hễ Frontend (B) hay Nhóm trưởng (D) rảnh là kéo task của Sprint sau lên làm trước. Bất cứ công nghệ nào lạ đều phải có task "Nghiên cứu" cho Nhóm trưởng hoặc dev phụ trách.

---

## Sprint 1: Lên Móng Hạ Tầng & Đăng Nhập (Đã xong)
*(Sprint này anh em đã làm setup Vercel, Neon DB, Github với luồng đăng nhập)*

---

## Sprint 2: Trả Nợ Code Cũ & Xây Dựng Bộ Não AI (Test qua FastAPI)
**(Thời gian: 05-Sep đến 18-Sep)**

### US 2.1: Sửa lỗi tồn đọng, hoàn thiện tài liệu và phần đăng nhập
*Mô tả: Là một Lập trình viên, tôi muốn dọn dẹp code cũ và chuẩn hóa luồng đăng nhập để hệ thống có nền tảng vững chắc cho các tính năng AI.*
- **Tasks:**
  - [C] [Document] Cập nhật file README.md và CONTRIBUTING.md (1.5h)
  - [C] [Document] Viết file hướng dẫn Nghiệm thu Sprint 1 (2h)
  - [D] [Database] Tạo nhánh Môi trường Database trên Neon.tech (1h)
  - [A] [BE] Cấu trúc lại luồng Xác thực Access/Refresh Token (2.5h)
  - [D] [Document] Viết Database Dictionary giải thích các bảng (2h)
  - [D] [DevOps] Thiết lập biến môi trường Cloud Secrets (1h)
  - [A] [QA] Viết Unit Test cho API Auth Middleware (2h)
  - [B] [QA] Test giao diện luồng đăng nhập Email/Password xem có mượt không. (1.5h)
  - [D] [DevOps] Setup Github Actions: Cứ ai push code lên nhánh Dev là tự động chạy test FastAPI. (2.5h)
  - [D] [Management] Review PR: Đọc soát toàn bộ code/tài liệu của [A], [B], [C] đẩy lên, gỡ rối conflict và Merge code. (2h)

### US 2.2: Nghiên cứu tổng quan luồng chạy của các con Agent
*Mô tả: Là một Kỹ sư AI, tôi muốn xác định rõ luồng chạy và dữ liệu đầu vào/ra của các Agent để cả team có chung một bức tranh tổng thể trước khi bắt đầu code.*
- **Tasks:**
  - [C] [AI] Đóng vai học sinh: Liệt kê 20 kịch bản thực tế (chửi thề, lười biếng, hỏi lạc đề) làm đầu vào cho AI. (2.5h)
  - [C] [Research] Nghiên cứu: Đọc tài liệu Google Gemini (streaming, JSON format). Viết file `GEMINI_RESEARCH.md`. (2h)
  - [C] [AI] Chốt lại đầu vào/đầu ra (Input/Output JSON) giữa các con Agent để ráp code không bị lệch. (1.5h)
  - [C] [Document] Viết 1 file tài liệu ngắn `AI_FLOW.md` chốt luồng để anh em nhìn vào đó mà code. (1.5h)
  - [A] [QA] Setup Postman Collection sẵn sàng với các biến môi trường để test API của AI. (1h)
  - [A] [BE] Làm thử 1 cái script nhỏ gọi thử 1 con Gemini lên xem nó trả lời có đúng format không. (1h)
  - [All] [Management] Cả team họp 30 phút rà lại cái sơ đồ luồng này do [D] chủ trì. (1h)
  - [D] [Design] Vẽ sơ đồ kiến trúc hệ thống tổng thể (System Architecture) trên Draw.io cho oai. (2h)
  - [D] [Management] Review PR: Duyệt file AI_FLOW và các kịch bản của team, chốt kiến trúc hệ thống và Merge tài liệu. (1.5h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Tài liệu kịch bản kiểm thử (`test_scenarios.md`) hoàn thành với ít nhất 20 tình huống thực tế bao quát 4 nhóm: hỏi bài đúng, đòi giải hộ, hỏi lạc đề, và chửi thề/toxic.
  - File nghiên cứu `docs/GEMINI_RESEARCH.md` được hoàn thiện, ghi nhận chi tiết cơ chế Structured Outputs, Streaming và có kèm code mẫu Python chạy được.
  - Thống nhất và chốt cấu trúc JSON Schema chuẩn cho toàn bộ Input/Output dữ liệu trao đổi giữa các Agent (Orchestrator, Tutor, Checker, Safety).
  - Tài liệu luồng `docs/AI_FLOW.md` và sơ đồ kiến trúc hệ thống (`docs/architecture.png`) hoàn thiện, trực quan hóa đầy đủ luồng đi từ Frontend đến Gemini API.
  - Postman Collection cùng script test Python (`test_gemini.py`) kết nối thành công tới Gemini API, xác thực dữ liệu trả về đúng JSON Schema quy định.

### US 2.3: Xây dựng AI Bộ não điều phối (Orchestrator)
*Mô tả: Là một Người dùng, tôi muốn hệ thống có một AI Điều phối (Orchestrator) để phân loại và điều hướng chính xác câu hỏi của tôi đến đúng Agent xử lý.*
- **Tasks:**
  - [A] [BE] Cấu trúc lại để đầu ra của AI bắt buộc phải là JSON cho dễ đọc. (1h)
  - [C] [AI] Viết hướng dẫn (Prompt) dặn dò con AI điều phối nhiệm vụ của nó. (2h)
  - [A] [BE] Viết code backend gọi AI và ép nó nhả ra file JSON. (1.5h)
  - [A] [BE] Làm cái luồng điều hướng: AI phán câu này của Agent nào thì quăng câu đó qua Agent đó. (1.5h)
  - [C] [AI] Viết kịch bản cho Agent Bảo Vệ: list các từ khóa cấm, các câu chửi thề phổ biến. (2h)
  - [C] [AI] Code logic cho Agent Bảo Vệ: quét tin nhắn trước rồi mới cho vào trong. (1.5h)
  - [D] [Database] Tạo bảng lưu vết trong DB để xem con Điều Phối nó quyết định thế nào. (1.5h)
  - [A] [BE] Viết hàm lưu log mỗi lần nó chia việc xong. (1h)
  - [C] [QA] Test API trên Swagger với 20 câu hỏi xoáy đáp xoay (dùng kịch bản của B). (1.5h)
  - [D] [QA] Viết script test ngầm xem con Điều Phối chia việc đúng được bao nhiêu %. (2.5h)
  - [D] [DevOps] Setup file docker-compose.yml để ae dev chạy thử database ở máy tính (Local) cho lẹ. (2h)
  - [D] [Management] Review PR: Đọc từng dòng code API của [A] và Prompt của [C], chạy thử Postman trước khi Approve & Merge. (2.5h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - AI Orchestrator phân loại chính xác câu hỏi của học sinh vào 4 nhóm nghiệp vụ chính: `KNOWLEDGE_TRACING`, `MISCONCEPTION`, `SCAFFOLDING`, `SAFETY`.
  - Đầu ra của Orchestrator luôn tuân thủ 100% định dạng JSON theo Pydantic Schema quy định (không bị vỡ hoặc bọc bởi markdown block).
  - Agent Bảo Vệ (Safety Guard) lọc và chặn đứng 100% các tin nhắn chứa từ khóa độc hại/chửi thề ngay tại cửa ngõ trước khi chuyển tới Orchestrator.
  - Module Router trong FastAPI tiếp nhận và điều hướng chính xác payload câu hỏi sang handler của Agent chuyên trách tương ứng.
  - Mọi quyết định phân loại của Orchestrator được tự động ghi nhận đầy đủ vào bảng `AgentInternalLog` trong Database.
  - Hệ thống vượt qua bài kiểm thử ngầm trên tập 20 câu hỏi xoáy đáp xoay với tỷ lệ phân luồng chính xác đạt trên 85%.

### US 2.4: Làm Agent Gia sư Socratic (Tuyệt đối không giải hộ)
*Mô tả: Là một Học sinh, tôi muốn nhận được các gợi ý từng bước từ AI Gia sư để tự mình suy nghĩ và tìm ra đáp án thay vì nhận kết quả trực tiếp.*
- **Tasks:**
  - [C] [AI] Viết câu lệnh răn đe thật gắt: "Mày tuyệt đối không được đưa kết quả". (2h)
  - [A] [BE] Gom 5 câu chat gần nhất nhét vào làm ngữ cảnh để AI không bị quên. (1.5h)
  - [C] [AI] Viết prompt dặn AI cách hỏi ngược lại học sinh để gợi ý. (1.5h)
  - [A] [BE] Code tính năng bắt AI phải tự nháp ngầm ra lời giải trước khi trả lời. (2h)
  - [A] [BE] Bóc tách cái file JSON AI trả về: phần nháp thì giấu đi, phần nói thì show ra. (1h)
  - [B] [Research] Nghiên cứu: Cách render hiển thị Markdown Toán học từ API về sau. Viết `MARKDOWN_RESEARCH.md`. (2h)
  - [A] [BE] Làm API Endpoint riêng cho con Gia Sư để dễ gọi test. (1.5h)
  - [D] [Database] Lưu cái nháp ngầm của AI xuống DB để sau này lôi ra coi nó nghĩ gì. (1h)
  - [C] [AI] Chỉnh thông số Temperature để con AI nói chuyện tự nhiên mà vẫn logic. (1h)
  - [C] [QA] Đóng vai học sinh ngoan cố, dùng Postman ép AI khai kết quả để test độ cứng. (2h)
  - [D] [DevOps] Cấu hình Logging xịn (thư viện Loguru) để ghi log ra file thay vì in console. (1.5h)
  - [D] [Management] Review PR: Soi kỹ đoạn xử lý bóc tách JSON của [A], kiểm tra chất lượng Prompt của [C] rồi Merge nhánh. (2h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - AI Gia sư tuân thủ triệt để phương pháp Socratic: chỉ đặt câu hỏi gợi mở, tuyệt đối kiên định không đưa ra đáp án cuối cùng (pass 100% các kịch bản học sinh ép cung).
  - Hệ thống tự động gom đúng 5 lượt hội thoại (turns) gần nhất làm ngữ cảnh để AI duy trì tính liền mạch trong bài học.
  - AI sinh ra phần nháp ngầm (`thought_process`) phục vụ kiểm toán mô hình nhưng Backend bóc tách loại bỏ, chỉ gửi `student_response` về Frontend.
  - Dữ liệu nháp ngầm và phản hồi của Gia sư được lưu vết an toàn vào Database; tài liệu `MARKDOWN_RESEARCH.md` hoàn thành để chuẩn bị render toán học.
  - Endpoint `POST /api/tutor/chat` hoạt động độc lập, thông số temperature được tối ưu để câu trả lời tự nhiên mà vẫn đảm bảo tính logic.
  - Thư viện Loguru được tích hợp chuẩn chỉ, tự động in log màu trên terminal và lưu log xoay vòng (rotation) vào thư mục file log.

### US 2.5: Agent Giám thị (Check lỗi trước khi gửi)
*Mô tả: Là một Quản trị viên, tôi muốn có một AI Giám thị kiểm duyệt câu trả lời của AI Gia sư để đảm bảo hệ thống tuyệt đối không bao giờ giải hộ bài cho học sinh.*
- **Tasks:**
  - [C] [QA] Kịch bản test: Tự nghĩ ra 10 câu trả lời lộ đáp án trắng trợn để đưa cho Giám thị bắt lỗi. (1.5h)
  - [C] [AI] Viết prompt cho con Giám Thị, yêu cầu nó chấm điểm câu trả lời của Gia Sư. (2h)
  - [A] [BE] Quy định kết quả giám thị trả về qua API: Điểm từ 0-1, và lý do tại sao bắt lỗi. (1h)
  - [A] [BE] Code chức năng gọi Giám Thị chạy ngầm ngay sau khi Gia Sư vừa sinh chữ xong. (1.5h)
  - [A] [BE] Code vòng lặp trong Backend: Nếu Giám Thị cho dưới 0.7 điểm thì bắt Gia Sư viết lại. (2h)
  - [A] [BE] Giới hạn lặp tối đa 3 lần thôi kẻo treo cả hệ thống. (1h)
  - [C] [AI] Nhét cái lý do bị bắt lỗi của Giám Thị vào cho con Gia Sư đọc để nó chừa. (1.5h)
  - [C] [AI] Nếu lặp 3 lần vẫn lỗi thì đưa ra câu xin lỗi mặc định cho xong. (1h)
  - [A] [DevOps] In log ra màn hình console của FastAPI màu đỏ chói lọi để dev dễ thấy vòng lặp. (1h)
  - [C] [QA] Chạy test toàn luồng: Dùng kịch bản lộ đáp án gửi qua API xem Giám Thị có tóm cổ không. (2h)
  - [D] [QA] Viết script stress-test (K6 hoặc Locust) bắn 100 request/giây xem vòng lặp có sập server không. (2h)
  - [D] [Management] Review PR: Test thử vòng lặp Giám thị của [A] trên nhánh Dev xem có bị lặp vô tận không rồi mới Merge code. (2h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Agent Giám thị (Auditor) đánh giá chuẩn xác mức độ tuân thủ Socratic và chấm điểm tin cậy trên thang từ 0.0 đến 1.0 kèm lý do bắt lỗi (`critique`).
  - Luồng kiểm duyệt chạy ngầm tự động kích hoạt ngay khi Gia sư vừa sinh chữ; nếu điểm số < 0.7 thì câu phản hồi lập tức bị chặn.
  - Cơ chế Retry tự động đưa lý do vi phạm ngược lại cho Gia sư để sinh lại câu trả lời mới phù hợp hơn.
  - Cơ chế ngắt mạch an toàn giới hạn tối đa 3 lần retry; nếu vẫn lỗi thì tự động fallback trả về câu xin lỗi mặc định, tránh treo server.
  - Console FastAPI in cảnh báo màu đỏ nổi bật mỗi khi có sự kiện Giám thị bắt lỗi và kích hoạt vòng lặp sinh lại.
  - Hệ thống vượt qua bài stress-test 100 request/giây mà không bị crash, rò rỉ bộ nhớ hoặc rơi vào vòng lặp vô tận.

### US 2.6: Thiết kế và dựng khung giao diện cơ bản (Login, Trang chủ, Trang khách)
*Mô tả: Là một Khách truy cập, tôi muốn có các trang Đăng nhập, Trang chủ và Trang khách thân thiện để dễ dàng tìm hiểu và bắt đầu sử dụng hệ thống.*
- **Tasks:**
  - [B] [Design] Lên ý tưởng và thiết kế (Figma/Sketch) cho trang Đăng nhập / Đăng ký. (2h)
  - [B] [Design] Lên ý tưởng và thiết kế cho Trang chủ (Landing page) và Trang Khách (Guest). (2.5h)
  - [B] [FE] Code giao diện trang Đăng nhập / Đăng ký bằng Next.js và Tailwind CSS. (2.5h)
  - [B] [FE] Code giao diện Trang chủ tĩnh (giới thiệu tính năng, footer). (2h)
  - [B] [FE] Code giao diện Trang Khách (cảnh báo chưa đăng nhập, chọn khối lớp). (2h)
  - [B] [FE] Ráp API Login vào giao diện Đăng nhập vừa code xong để test thực tế. (1.5h)
  - [B] [FE] Responsive: Chỉnh CSS để các trang này hiển thị đẹp trên điện thoại. (2h)
  - [D] [QA] Review toàn bộ giao diện 3 trang này xem có lỗi CSS hay bể layout không. (1.5h)
  - [D] [DevOps] Cấu hình Vercel tự động Deploy Frontend mỗi khi có PR mới để test giao diện. (1.5h)
  - [D] [Management] Review PR: Kéo nhánh UI của [B] về máy chạy thử mượt mà trên mobile chưa rồi mới Merge. (2h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Bộ thiết kế Figma hoàn thiện, đồng bộ màu sắc và bố cục cho 3 màn hình: Đăng nhập/Đăng ký, Trang chủ (Landing page) và Trang Khách (Guest).
  - Dựng giao diện hoàn chỉnh bằng Next.js (App Router) và Tailwind CSS, chuẩn Responsive 100% trên Desktop, Tablet và Mobile.
  - Form Đăng nhập kết nối thành công với API Backend, nhận và lưu trữ an toàn Access/Refresh Token vào Cookie/LocalStorage.
  - Trang Khách (Guest) hiển thị đúng cảnh báo trải nghiệm dùng thử và cho phép người dùng chọn Khối lớp học tập.
  - Cấu hình thành công Vercel GitHub App tự động tạo Preview Deployment mượt mà mỗi khi tạo Pull Request mới.

## Sprint 3: Dựng Giao Diện Chat & Quản Lý Lịch Sử
**(Thời gian: 19-Sep đến 02-Oct)**

### US 3.1: Vẽ giao diện Chat & Tích hợp Luồng Chat
*Mô tả: Là một Học sinh, tôi muốn có một giao diện chat trực quan với khả năng hiển thị công thức Toán học để tôi có thể trao đổi với AI một cách dễ dàng.*
- **Tasks:**
  - [B] [Research] Nghiên cứu: Cách dùng thư viện Katex hiển thị công thức toán học. Viết `KATEX_RESEARCH.md`. (2h)
  - [B] [Design] Vẽ thiết kế khung chat bên trái (Sidebar) để lưu lịch sử bài học. (1.5h)
  - [B] [Design] Vẽ thiết kế khung chat chính (khu vực nhập chữ, bong bóng chat). (2h)
  - [B] [FE] Code bộ khung giao diện chính (Header, Sidebar, phần chat giữa) bằng Next.js. (2h)
  - [B] [FE] Làm cái ô nhập chat sao cho gõ nhiều chữ thì nó tự động phình to ra. (2h)
  - [B] [FE] Code cái bong bóng chat cho đẹp, phân biệt được câu của người và câu của AI. (2h)
  - [B] [FE] Cài thư viện Katex lên giao diện để dịch công thức Toán. (1.5h)
  - [A] [FE] Ráp API chat của Backend vào giao diện để gửi chữ xuống và nhận chữ về. (2h)
  - [C] [QA] Test thử độ trễ (latency) khi API trả chữ về giao diện xem có mượt không. (1.5h)
  - [D] [QA] Review toàn bộ giao diện, thu nhỏ trên iPhone xem có bị vỡ chữ không. (1.5h)
  - [A] [Research] Nghiên cứu cấu hình WebSocket/Server-Sent Events (SSE) để chat realtime mượt hơn. Viết SSE_RESEARCH.md. (2h)
  - [D] [Management] Review PR: Kéo nhánh giao diện Chat của [B] về, chạy chung với Backend của [A], test luồng E2E rồi Merge. (2.5h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Khung giao diện Chat hoàn chỉnh gồm Header, Sidebar lịch sử và khu vực hội thoại chính được bố cục chuyên nghiệp bằng Next.js.
  - Textarea nhập tin nhắn tự động co giãn chiều cao (auto-resize) theo nội dung gõ và bong bóng chat phân biệt rõ người dùng vs AI.
  - Tích hợp thành công thư viện KaTeX hiển thị chuẩn xác các ký hiệu và công thức toán học dạng LaTeX trong tin nhắn.
  - Kết nối thành công API chat Backend qua HTTP POST với trạng thái loading trực quan và thời gian phản hồi chờ dưới 3 giây.
  - Giao diện hiển thị sắc nét, không bị vỡ bố cục hay lỗi bàn phím ảo che khuất trên màn hình điện thoại di động.
  - Báo cáo nghiên cứu `docs/SSE_RESEARCH.md` hoàn thành, đánh giá giải pháp tối ưu cho việc streaming phản hồi realtime.

### US 3.2: Lưu tin nhắn vào Database & Đồng bộ dữ liệu
*Mô tả: Là một Học sinh, tôi muốn toàn bộ tin nhắn của mình được lưu trữ tự động để không bị mất dữ liệu khi tải lại trang hoặc mở lại trình duyệt.*
- **Tasks:**
  - [B] [Research] Nghiên cứu: Cách dùng Zustand quản lý State thay Context. Viết `ZUSTAND_RESEARCH.md`. (2h)
  - [D] [Database] Bổ sung bảng Phiên chat (Session) và Tin nhắn (Message) vào database. (2h)
  - [D] [Database] Chạy lệnh cập nhật database và ngó thử xem bảng lên chưa. (1h)
  - [A] [BE] Viết API để tạo ra một Phiên chat mới. (1.5h)
  - [A] [BE] Viết API để lưu từng câu tin nhắn vào database. (1.5h)
  - [B] [FE] Cài thư viện Zustand để quản lý danh sách tin nhắn trên web. (2h)
  - [B] [FE] Viết hàm cập nhật lại màn hình ngay khi người dùng bấm gửi tin nhắn. (2h)
  - [A] [FE] Code logic: Backend AI rep xong là Frontend tự động gọi API lưu xuống database. (2h)
  - [C] [QA] Test bảo mật: Lấy token user này cố tình chat vào phiên học của user kia. (2h)
  - [D] [QA] Test lại việc F5 trình duyệt xem tin nhắn có load lại đầy đủ không. (1.5h)
  - [D] [DevOps] Setup công cụ Prisma Studio để ae team vào xem thẳng database trên trình duyệt. (1h)
  - [D] [Management] Review PR: Rà soát kỹ cấu trúc Zustand của [B] và API lưu DB của [A], đảm bảo không memory leak rồi Merge. (2h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Database Schema bổ sung thành công 2 bảng `Session` và `Message` với đầy đủ ràng buộc khóa ngoại và cascade delete.
  - Endpoint `POST /api/sessions` và `POST /api/messages` hoạt động ổn định, lưu trữ chuẩn xác phiên chat và từng câu tin nhắn.
  - Quản lý State toàn cục bằng Zustand (`useChatStore`) được thiết lập hoàn chỉnh, có tài liệu hướng dẫn `docs/ZUSTAND_RESEARCH.md`.
  - Cơ chế Optimistic UI: Tin nhắn của học sinh xuất hiện tức thì trên giao diện ngay khi bấm gửi, không có độ trễ thị giác.
  - Dữ liệu hội thoại được bảo toàn 100% khi người dùng F5 hoặc mở lại trình duyệt; phản hồi của AI tự động đồng bộ xuống DB.
  - Cơ chế phân quyền chặn đứng tuyệt đối hành vi dùng token của user này để đọc hoặc gửi tin nhắn vào phiên chat của user khác (403 Forbidden).

### US 3.3: Quản lý Lịch sử bài học trên thanh Sidebar
*Mô tả: Là một Học sinh, tôi muốn có thanh quản lý lịch sử bên trái để có thể xem lại, tạo mới hoặc xóa các bài học cũ bất cứ lúc nào.*
- **Tasks:**
  - [A] [BE] Viết API lấy danh sách các phiên chat cũ của user đem ra. (2h)
  - [B] [FE] Đưa danh sách này hiển thị lên thanh sidebar bên trái. (2h)
  - [A] [BE] Viết API để bấm vào bài cũ thì lôi toàn bộ tin nhắn bài đó ra. (2h)
  - [B] [FE] Code logic: Bấm qua bài khác là màn hình chat phải nhảy sang dữ liệu mới ngay. (2h)
  - [B] [FE] Làm nút "Chat mới": bấm vào thì màn hình trống trơn chờ chat. (1.5h)
  - [C] [AI] Viết prompt bắt AI đọc 1 câu chat đầu tiên rồi tự đặt tên bài học (tối đa 5 chữ). (2h)
  - [A] [BE] Chạy ngầm việc gọi AI đặt tên này để không làm chậm màn hình chat. (1.5h)
  - [B] [FE] Khi AI đặt tên xong, cập nhật lại cái tên ở thanh sidebar ngay lập tức. (1.5h)
  - [B] [FE] Làm nút 3 chấm nhỏ nhỏ cạnh tên bài học để có menu Xóa/Sửa. (1.5h)
  - [A] [BE] Viết API xóa phiên chat và làm chức năng bấm xóa là mất luôn trên màn hình. (2h)
  - [D] [Database] Tối ưu hóa Database: Đánh Index cho cột User ID để load lịch sử chat nhanh hơn. (1.5h)
  - [D] [Management] Review PR: Soi code API lịch sử của [A] và UI Sidebar của [B], xử lý conflict rác rồi Merge. (2h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Sidebar bên trái tải và hiển thị danh sách các phiên chat cũ của đúng user đang đăng nhập, có highlight phiên đang hoạt động.
  - Thao tác nhấp chọn giữa các phiên chat khác nhau chuyển đổi dữ liệu tin nhắn trên màn hình chính tức thì và mượt mà.
  - Nút "Chat mới" dọn sạch khung chat hiện tại và khởi tạo phiên học mới sẵn sàng tiếp nhận câu hỏi.
  - AI chạy ngầm tự động đọc câu hỏi đầu tiên để đặt tiêu đề bài học ngắn gọn (tối đa 5 từ) và cập nhật realtime lên Sidebar.
  - Menu tùy chọn (3 chấm) cho phép đổi tên hoặc xóa vĩnh viễn phiên chat (đồng bộ xóa cả trong Database và trên màn hình).

## Sprint 4: Hình ảnh OCR, Khách dùng thử & Giao diện xịn
**(Thời gian: 03-Oct đến 16-Oct)**

### US 4.1: Làm chức năng gửi ảnh bài toán
*Mô tả: Là một Học sinh, tôi muốn có thể tải lên hình ảnh bài toán của mình để không phải mất công gõ tay các phương trình toán học phức tạp.*
- **Tasks:**
  - [D] [Research] Nghiên cứu: Cách dùng AWS S3 / Cloudinary để up ảnh. Viết `S3_RESEARCH.md`. (2h)
  - [D] [DevOps] Tạo tài khoản AWS S3/Cloudinary để lấy chỗ lưu trữ ảnh. (1h)
  - [B] [FE] Làm nút bấm hình cái kẹp ghim để chọn file ảnh đưa lên. (1.5h)
  - [B] [FE] Viết code JS nén ảnh bớt lại cho nhẹ trước khi gửi lên mạng. (2h)
  - [A] [BE] Viết API đẩy tấm ảnh này lên cloud rồi lấy đường link trả về. (2.5h)
  - [B] [FE] Hiển thị tấm ảnh thu nhỏ trên chỗ gõ chữ, kèm nút X để bấm xóa. (1.5h)
  - [D] [Database] Cập nhật database để lưu thêm đường link ảnh cho tin nhắn. (1h)
  - [B] [FE] Khóa nút gửi tin nhắn lúc ảnh đang được tải lên. (1h)
  - [B] [FE] Làm cái chức năng bấm đúp vào tấm ảnh thì nó phóng to đùng ra. (2h)
  - [C] [QA] Test hệ thống: Lấy cục ảnh nặng tầm 5MB test thử xem tải nổi không. (1.5h)
  - [D] [DevOps] Viết cronjob tự động dọn dẹp (xóa ảnh rác) trên S3 mỗi tuần để đỡ tốn tiền server. (2h)
  - [D] [Management] Review PR: Code review chức năng nén ảnh của [B] và upload AWS của [A], dọn dẹp biến môi trường, Merge nhánh. (2.5h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Hoàn thành tài liệu nghiên cứu `docs/S3_RESEARCH.md` và thiết lập bucket AWS S3 / Cloudinary với quyền truy cập an toàn.
  - Nút bấm kẹp ghim trên thanh chat mở hộp thoại tải ảnh, hỗ trợ xem trước ảnh thu nhỏ (thumbnail preview) và có nút "X" để hủy ảnh.
  - Thư viện nén ảnh Client-side hoạt động trơn tru, nén ảnh tự động xuống dưới 1MB trước khi gửi lên máy chủ.
  - Endpoint `POST /api/upload` tiếp nhận file, lưu trữ lên Cloud Storage thành công và trả về URL ảnh HTTPS lưu vào bảng `Message`.
  - Nút gửi tin nhắn tự động bị vô hiệu hóa (disabled) kèm trạng thái loading trong suốt quá trình ảnh đang được tải lên.
  - Tính năng Modal/Lightbox phóng to ảnh khi nhấp đúp hoạt động tốt; thiết lập cronjob tự động dọn dẹp ảnh rác định kỳ trên Cloud.

### US 4.2: Dạy AI đọc chữ trong ảnh (OCR)
*Mô tả: Là một Học sinh, tôi muốn AI có khả năng đọc và hiểu chữ viết hoặc phương trình trong ảnh tôi gửi để có thể hướng dẫn tôi giải bài một cách chính xác.*
- **Tasks:**
  - [C] [Research] Nghiên cứu: Cách truyền hình ảnh vào Gemini Vision. Viết `VISION_RESEARCH.md`. (2h)
  - [A] [BE] Sửa lại code gọi Google Gemini, gói cái hình ảnh kẹp vô chung với chữ. (2h)
  - [C] [AI] Nhắc con AI Điều Phối: Nhìn hình rồi móc hết chữ ra giùm cái. (2h)
  - [A] [BE] Viết thuật toán tiết kiệm token: Chỉ gửi hình cho AI ở lần chat đầu tiên. (2h)
  - [C] [AI] Dặn con Gia Sư: Giải bài dựa vào mấy chữ trong hình mài vừa đọc nha. (2h)
  - [A] [BE] Viết bẫy lỗi: Hình mờ quá hoặc ảnh bậy bạ thì báo lỗi đàng hoàng. (1.5h)
  - [B] [FE] Hiển thị trên màn hình: "AI đang ráng nhìn cái hình nè...". (1.5h)
  - [B] [QA] Kiếm 5 cái ảnh bài toán lắt léo (chữ viết tay) quăng vô test AI. (1.5h)
  - [D] [QA] Review chéo luồng xử lý ảnh xem có bị rò rỉ token quá nhiều không. (1.5h)
  - [D] [DevOps] Cấu hình giới hạn dung lượng upload (Max 5MB) trên Nginx/FastAPI. (1h)
  - [D] [Management] Review PR: Test thử luồng OCR bằng hình thật, đọc soát code Prompt Vision của [C] và API của [A] trước khi Merge. (2.5h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Hoàn thành báo cáo nghiên cứu `docs/VISION_RESEARCH.md`, nắm vững phương pháp truyền ảnh vào Gemini Vision.
  - Backend hỗ trợ xử lý Multimodal Payload, kết hợp đồng thời Text Prompt và Image Data gửi lên Gemini API.
  - AI trích xuất chính xác công thức toán và chữ viết tay trong ảnh với độ chính xác kiểm thử đạt trên 80%.
  - Cơ chế tối ưu chi phí token: Chỉ nạp dữ liệu ảnh ở câu chat đầu tiên; các lượt gợi ý sau chỉ sử dụng văn bản đã được trích xuất.
  - Trạng thái UI hiển thị thông điệp "AI đang quan sát và phân tích hình ảnh..." tạo trải nghiệm tương tác tự nhiên.
  - Middleware trên Nginx và Backend chặn cứng các file vượt quá 5MB và xử lý bắt lỗi lịch sự khi ảnh mờ hoặc không hợp lệ.

### US 4.3: Chế độ xài thử cho khách (Guest)
*Mô tả: Là một Khách truy cập, tôi muốn được dùng thử hệ thống (chat tối đa 5 câu) để trải nghiệm chất lượng AI trước khi quyết định tạo tài khoản đăng ký.*
- **Tasks:**
  - [A] [Research] Nghiên cứu: Cơ chế cấp phát UUID cho user khách chưa đăng nhập. Viết `GUEST_RESEARCH.md`. (1.5h)
  - [B] [FE] Viết code tạo ra một cái ID ẩn danh lưu lén vào máy người dùng. (2h)
  - [A] [BE] Sửa phần bảo mật: ID ẩn danh này vẫn được quyền xài API chat. (2h)
  - [B] [FE] Làm biến đếm: Khách vô danh chỉ được gửi đúng 5 tin nhắn là khóa mỏ. (2h)
  - [B] [FE] Vẽ cái bảng thông báo: "Hết lượt rồi, đăng nhập đi bồ" chặn giữa màn hình. (2h)
  - [D] [Database] Sửa DB User: Bổ sung thêm trường cấp bậc (Lớp mấy). (1h)
  - [B] [FE] Làm cái trang thông tin cá nhân cho Học sinh vô chọn Khối Lớp. (2h)
  - [A] [BE] Viết API lưu Khối Lớp mà học sinh vừa chọn. (1.5h)
  - [C] [QA] Test luồng: Chat thử 3 câu, xong bấm đăng nhập xem 3 câu đó có được giữ lại không. (2h)
  - [D] [Database] Tạo bảng Redis cache để đếm lượt chat của khách vô danh nhanh hơn là chọc vào DB. (2.5h)
  - [D] [Management] Review PR: Rà soát lỗ hổng bảo mật chỗ cấp ID ẩn danh của [A] và [B], đảm bảo kín kẽ rồi Merge. (2h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Khách vãng lai tự động được cấp một UUID ẩn danh lưu trữ bền vững tại Client, có tài liệu kiến trúc `docs/GUEST_RESEARCH.md`.
  - Middleware Backend cho phép Guest UUID được quyền gọi API chat thử mà không cần đăng nhập tài khoản.
  - Bộ đếm tin nhắn giới hạn nghiêm ngặt tối đa 5 lượt chat cho mỗi khách; vượt quá 5 câu sẽ hiển thị modal popup yêu cầu đăng nhập.
  - Giao diện Onboarding cho phép người dùng chọn Khối lớp học tập và API lưu thông tin khối lớp vào hồ sơ thành công.
  - Khi khách quyết định đăng nhập/đăng ký, toàn bộ 5 tin nhắn đã trao đổi trước đó được bảo lưu và chuyển quyền sở hữu sang tài khoản mới.

### US 4.4: Làm Giao diện ban đêm (Dark Mode) & Hoạt ảnh vui nhộn
*Mô tả: Là một Học sinh, tôi muốn có chế độ Dark Mode và các hiệu ứng trực quan (như pháo bông) để có trải nghiệm học tập thú vị và đỡ mỏi mắt hơn.*
- **Tasks:**
  - [B] [Research] Nghiên cứu: Cấu hình Tailwind Dark mode chuẩn. Viết `DARKMODE_RESEARCH.md`. (1.5h)
  - [B] [FE] Cài thư viện `next-themes` bọc quanh hệ thống. (1.5h)
  - [B] [Design] Chọn tông màu xanh đen cho cái chế độ Dark Mode. (1.5h)
  - [B] [FE] Lướt hết các component đổi lại class Tailwind (vd từ nền trắng sang nền đen). (3h)
  - [B] [FE] Làm cái nút gạt qua gạt lại sáng/tối trên góc màn hình cho mượt. (1.5h)
  - [B] [FE] Cài thư viện `canvas-confetti` làm pháo bông bắn bùm chéo. (1h)
  - [B] [FE] Code logic: Phát hiện trong JSON AI giải xong bài là kích nổ pháo bông. (2h)
  - [B] [FE] Khi AI đang nghĩ thì hiển thị con cú nhăn nhó, khi rảnh thì chớp mắt. (2.5h)
  - [D] [QA] Mở điện thoại coi thử mấy cái pháo bông có làm giật lag máy không. (1.5h)
  - [D] [DevOps] Cấu hình ESLint và Prettier cho Frontend để ép ae code chuẩn format. (1.5h)
  - [D] [Management] Review PR: Kéo code Lottie và Darkmode của [B] về máy, đo thử FPS xem giật không rồi Merge. (2h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Chuyển đổi mượt mà giữa Dark Mode và Light Mode thông qua thư viện `next-themes`, không bị chớp giật (FOUC) khi tải trang.
  - Toàn bộ các trang và component cốt lõi hiển thị chuẩn mực trên nền tối với độ tương phản văn bản đạt chuẩn WCAG.
  - Hiệu ứng pháo bông (`canvas-confetti`) tự động kích hoạt đẹp mắt ngay khi phát hiện AI xác nhận học sinh đã hoàn thành bài toán.
  - Hoạt ảnh Lottie linh vật Cú Socratic hiển thị đúng ngữ cảnh: biểu cảm suy nghĩ khi chờ API và chớp mắt vui vẻ ở trạng thái nghỉ.
  - Đo đạc hiệu năng trên thiết bị di động duy trì ổn định 60 FPS, không gây giật lag khi kích hoạt đồng thời animation và dark mode.

## Sprint 5: Đánh giá học lực & Làm trang Admin
**(Thời gian: 17-Oct đến 30-Oct)**

### US 5.1: Đánh giá trình độ học sinh tự động (Knowledge Tracing)
*Mô tả: Là một Hệ thống, tôi muốn tự động đánh giá và phân loại trình độ học lực của học sinh để AI có thể điều chỉnh mức độ gợi ý cho phù hợp với từng em.*
- **Tasks:**
  - [C] [Research] Nghiên cứu: Thuật toán cộng trừ điểm học lực Knowledge Tracing. Viết `KT_RESEARCH.md`. (2h)
  - [D] [Database] Tạo thêm bảng lưu trữ xem học sinh thạo kỹ năng nào, dở kỹ năng nào. (1.5h)
  - [D] [Database] Bổ sung cấp bậc (Gà mờ, Trung bình, Trùm) vào bảng User. (1h)
  - [A] [BE] Viết API tự tính điểm cộng/trừ sau mỗi bài học. (2.5h)
  - [C] [AI] Code phạt điểm: Ăn vạ đòi giải hộ là trừ điểm nặng luôn. (2h)
  - [C] [AI] Nhét cái cấp bậc học sinh vào đầu con AI để nó biết lựa lời mà nói. (2h)
  - [B] [FE] Vẽ mấy cái huy hiệu (Đồng, Bạc, Vàng) gắn cạnh tên học sinh. (2h)
  - [B] [FE] Code cho nó tự load lại điểm để đổi huy hiệu không cần F5. (1.5h)
  - [C] [QA] Đóng giả học sinh chat đúng 5 câu xem cái huy hiệu có tự nhảy lên Vàng không. (2h)
  - [D] [Management] Review PR: Code review thuật toán tính điểm của [A] và UI Huy hiệu của [B], kiểm tra SQL injection rồi Merge. (2.5h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Thuật toán Knowledge Tracing hoạt động đúng quy tắc trong tài liệu `docs/KT_RESEARCH.md`, tự động cập nhật điểm kỹ năng sau mỗi bài học.
  - Bảng `UserSkillProgress` và cột `rank_tier` trên DB lưu trữ chính xác 3 cấp bậc học lực: Gà mờ, Trung bình, Trùm.
  - Phát hiện học sinh ăn vạ, lười biếng hoặc liên tục đòi đáp án trực tiếp sẽ tự động bị áp dụng cơ chế trừ điểm kỹ năng tương ứng.
  - Cấp bậc học lực của học sinh được tự động nạp vào System Prompt để AI Gia sư linh hoạt điều chỉnh độ khó và phong cách gợi ý.
  - Bộ huy hiệu (Đồng, Bạc, Vàng) hiển thị cạnh tên người dùng và tự động thăng hạng realtime ngay khi đạt đủ điểm mà không cần reload trang.

### US 5.2: Phân quyền & Trang chủ Admin
*Mô tả: Là một Quản trị viên, tôi muốn có một trang Dashboard riêng biệt để theo dõi các chỉ số thống kê và quản lý toàn bộ danh sách người dùng trong hệ thống.*
- **Tasks:**
  - [A] [BE] Viết code chặn cửa: Ai không phải ADMIN mà mò vô link `/admin` là đá ra liền. (2h)
  - [B] [FE] Dựng layout riêng biệt cho Admin (có menu bên trái, phần nội dung bự bên phải). (2h)
  - [A] [BE] Viết API lôi mấy số liệu như Tổng user, Tổng chat ra ngoài. (2h)
  - [B] [FE] Làm mấy cái thẻ thông tin to bự trên trang chủ hiển thị số. (1.5h)
  - [B] [FE] Gắn thư viện vẽ biểu đồ và vẽ biểu đồ số người chat trong tuần. (2h)
  - [A] [FE] Tách riêng đống code của Admin ra để không làm nặng web của học sinh. (1.5h)
  - [B] [FE] Làm bảng (Table) hiển thị danh sách học sinh, có lật trang. (2h)
  - [B] [FE] Đưa thêm cục tìm kiếm để gõ email là tìm ra ngay học sinh. (1.5h)
  - [C] [QA] Lấy acc học sinh cố tình gõ link admin xem có bị chặn thiệt không. (2h)
  - [D] [Management] Review PR: Rà soát middleware chặn quyền Admin của [A], xem UI Dashboard của [B] có vỡ không rồi Merge. (2h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Middleware kiểm tra Role chặn tuyệt đối người dùng không mang quyền `ADMIN` truy cập vào đường dẫn `/admin`.
  - Trang chủ Admin sở hữu layout quản trị chuyên biệt, hiển thị đầy đủ các thẻ thống kê tổng số user, tổng phiên chat và tin nhắn.
  - Tích hợp biểu đồ trực quan thể hiện lưu lượng hoạt động và số lượng học sinh tương tác trong 7 ngày gần nhất.
  - Bảng danh sách học sinh hiển thị đầy đủ thông tin, hỗ trợ phân trang (10, 25, 50 dòng/trang) và tìm kiếm tức thời theo email.
  - Tách biệt mã nguồn Admin (Code Splitting) đảm bảo không làm tăng dung lượng bundle tải về phía giao diện học sinh.

### US 5.3: Ban Nick & Đổi quyền User
*Mô tả: Là một Quản trị viên, tôi muốn có quyền thay đổi chức vụ hoặc khóa tài khoản của người dùng để duy trì an ninh và trật tự cho nền tảng.*
- **Tasks:**
  - [A] [BE] Viết API đổi chức vụ (Từ học sinh lên admin và ngược lại). (1.5h)
  - [A] [BE] Viết API khóa mỏ (Ban nick) một tài khoản bất kỳ. (1.5h)
  - [B] [FE] Làm cái nút "Thao tác" xổ ra bên cạnh mỗi học sinh trong bảng. (1.5h)
  - [B] [FE] Vẽ bảng cảnh báo chữ đỏ lè hỏi "Mày có chắc muốn khóa nick nó không?". (1h)
  - [A] [BE] Sửa phần bảo mật: Nick nào bị Ban là không cho gọi API nào nữa hết. (2h)
  - [B] [FE] Web học sinh: Nếu lỡ bị khóa mỏ thì văng thẳng ra trang đăng nhập. (2h)
  - [D] [Database] Chạy script cấy 1 acc Admin gốc vào database. (1h)
  - [C] [QA] Mở 2 màn hình: Vừa chat vừa lấy nick admin khóa mỏ xem có văng ngay không. (2h)
  - [D] [Management] Review PR: Đọc kỹ code Ban nick của [A], test thử xóa nick xem có lỗi không, an toàn thì Merge. (2h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Endpoint API cho phép Quản trị viên thay đổi vai trò giữa `STUDENT` và `ADMIN`, cùng chức năng khóa tài khoản (`is_banned: true`).
  - Nút thao tác trên mỗi dòng danh sách học sinh mở menu cho phép đổi quyền hoặc khóa tài khoản kèm modal cảnh báo màu đỏ xác nhận.
  - Token Middleware kiểm tra cờ `is_banned` và từ chối mọi request từ tài khoản bị khóa với mã lỗi 403 Forbidden.
  - Học sinh bị khóa nick khi đang thao tác sẽ lập tức bị hủy phiên và văng về trang Đăng nhập kèm thông báo tài khoản bị khóa.
  - Script Seed dữ liệu tạo sẵn tài khoản Super Admin mặc định an toàn; hệ thống chặn không cho phép Admin tự khóa chính mình.

## Sprint 6: Soi lỗi AI, Phụ huynh & Thư viện bài tập
**(Thời gian: 31-Oct đến 13-Nov)**

### US 6.1: Màn hình Soi Log AI (Để viết luận văn)
*Mô tả: Là một Kỹ sư AI, tôi muốn có giao diện xem chi tiết Log của hệ thống để phân tích, đánh giá độ chính xác của các Agent và trích xuất dữ liệu làm báo cáo.*
- **Tasks:**
  - [B] [FE] Tạo một trang mới trong Admin để xem chi tiết Log. (1.5h)
  - [A] [BE] Viết API lôi đống log AI chằng chịt từ dưới database lên. (2h)
  - [B] [FE] Code gom mớ hỗn độn này lại thành 1 cục: Điều Phối -> Gia Sư -> Giám Thị. (2.5h)
  - [B] [FE] Làm thanh màu hiển thị xem AI tự tin phán câu đó được bao nhiêu %. (1.5h)
  - [B] [FE] Đóng khung màu đỏ choét mấy chỗ bị Giám Thị bắt lỗi để dễ nhìn. (2h)
  - [B] [FE] Làm nút Copy để click phát là copy nguyên cục JSON. (1h)
  - [B] [FE] Bóp gọn giao diện lại cho vừa y trang A4 để in file PDF báo cáo. (2h)
  - [D] [QA] Lôi một đoạn chat dài 50 tin nhắn ra xem trang Admin có bị đơ không. (2h)
  - [D] [Management] Review PR: Soi code giao diện Log của [B], xem câu query JSON của [A] có làm nặng DB không rồi Merge. (2h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Giao diện `/admin/ai-logs` hiển thị chi tiết chuỗi suy luận liên hoàn theo đúng trình tự: Orchestrator -> Tutor -> Auditor (Giám thị).
  - Thanh chỉ số trực quan hiển thị mức độ tự tin (Confidence Score %) của AI cho từng quyết định phân loại và xử lý câu hỏi.
  - Các phân đoạn hoặc phản hồi bị Agent Giám thị bắt lỗi (kích hoạt retry) được đóng khung màu đỏ nổi bật kèm lý do cụ thể.
  - Nút bấm "Copy Raw JSON" sao chép toàn bộ object log vào clipboard với định dạng thụt dòng chuẩn chỉ với 1 thao tác bấm.
  - Định dạng in chuẩn khổ A4 (@media print) hỗ trợ xuất báo cáo PDF trực quan phục vụ lưu trữ tài liệu luận văn tốt nghiệp.

### US 6.2: Màn hình theo dõi cho Phụ huynh
*Mô tả: Là một Phụ huynh, tôi muốn liên kết tài khoản bằng mã bảo mật để có thể theo dõi tiến độ và lịch sử học tập của con cái mình.*
- **Tasks:**
  - [D] [Database] Thêm bảng dưới database để móc nối ID phụ huynh với ID con cái. (1.5h)
  - [A] [BE] Viết hàm tạo ra một cái mã 6 số ngẫu nhiên trên màn hình học sinh. (2h)
  - [B] [FE] Dựng giao diện màu ấm áp cho trang Phụ Huynh, có ô nhập 6 số. (2h)
  - [A] [BE] Viết API kiểm tra 6 số này đúng không, đúng thì lưu nối 2 người lại. (2h)
  - [A] [BE] Viết API lôi điểm số với bài học của đứa con ra. (2h)
  - [B] [FE] Vẽ cái biểu đồ cột xem đứa nhỏ tự lập được bao nhiêu phần trăm. (2h)
  - [B] [FE] Cho phép phụ huynh vô coi lại đoạn chat của con nhưng không có ô nhập chữ. (2h)
  - [A] [FE] Làm nút Hủy liên kết nếu ba mẹ không muốn theo dõi nữa. (1.5h)
  - [C] [QA] Test bảo mật: Phụ huynh A cố sửa URL để coi con phụ huynh B. (2h)
  - [D] [Management] Review PR: Rà soát luồng sinh mã 6 số của [A] và UI của [B], gỡ rối code trước khi Merge. (2h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Màn hình học sinh tạo được mã ghép đôi 6 số ngẫu nhiên (hết hạn sau 15 phút) và liên kết thành công tài khoản phụ huynh - học sinh vào DB.
  - Giao diện Phụ huynh sở hữu tông màu ấm áp, hiển thị bảng điểm, cấp bậc học lực và biểu đồ tỷ lệ "Tự lập trong học tập" của con.
  - Phụ huynh có thể xem lại toàn bộ lịch sử trò chuyện học tập của con ở chế độ chỉ đọc (Read-only), không có ô nhập chat.
  - Tính năng "Hủy liên kết" hoạt động chuẩn xác, lập tức thu hồi quyền truy cập theo dõi tiến độ của tài khoản phụ huynh tương ứng.
  - Kiểm thử bảo mật (IDOR): Chặn đứng triệt để hành vi phụ huynh thay đổi ID học sinh trên URL/API để xem lén dữ liệu của con nhà khác.

### US 6.3: Kho bài tập (Đề sẵn cho lẹ)
*Mô tả: Là một Học sinh, tôi muốn có một thư viện bài tập phân loại sẵn để có thể chọn ngay một bài khó và yêu cầu AI hướng dẫn giải nhanh chóng.*
- **Tasks:**
  - [D] [Database] Tạo bảng trong DB để lưu câu hỏi, đáp án, và phân loại môn học. (1.5h)
  - [B] [FE] Làm trang cho Admin đăng đề bài (gõ code markdown hiển thị toán). (2.5h)
  - [A] [BE] Viết mớ API để thêm, sửa, xóa các câu hỏi này. (2h)
  - [B] [FE] Làm trang "Khám phá" hiển thị các bài tập thành các ô vuông đẹp mắt. (2h)
  - [B] [FE] Thêm bộ lọc để học sinh tìm riêng Toán lớp 6, hoặc Văn lớp 7. (1.5h)
  - [A] [BE] Logic xịn: Học sinh ấn vô cái đề -> Tạo phiên học mới -> Truyền ID bài vào. (2h)
  - [C] [AI] Sửa não AI: Gắn thẳng cái đáp án gốc vào để nó lấy làm chuẩn. (2h)
  - [C] [QA] Đóng giả học sinh làm sai xem AI có sửa đúng đáp án gốc không. (2h)
  - [D] [Management] Review PR: Test chéo luồng tạo thư viện bài tập của [B], [A], [C]. Đảm bảo chạy mượt rồi Approve & Merge. (2h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Cơ sở dữ liệu và bộ API CRUD quản lý toàn diện ngân hàng câu hỏi, hỗ trợ Admin soạn thảo nội dung có công thức toán KaTeX.
  - Trang "Khám phá" hiển thị thư viện bài tập dưới dạng lưới thẻ bài học sinh động, hỗ trợ bộ lọc nhanh theo Môn học và Khối lớp.
  - Thao tác nhấp chọn bài tập tự động khởi tạo một phiên chat mới và nạp nội dung đề bài làm câu hỏi khởi đầu cho buổi học.
  - Lời giải mẫu (`solution_guide`) được nạp vào ngữ cảnh ẩn của AI Gia sư để làm thước đo chuẩn mực hướng dẫn từng bước.
  - Thử nghiệm thực tế: Khi học sinh tính toán sai, AI đối chiếu với đáp án mẫu và chỉ ra bước nhầm lẫn mà không để lộ kết quả cuối.

## Sprint 7: Trang chủ Marketing, Dọn rác & Bàn giao
**(Thời gian: 14-Nov đến 27-Nov)**

### US 7.1: Làm trang Landing Page tĩnh lùa gà
*Mô tả: Là một Khách truy cập, tôi muốn xem một trang Landing Page được thiết kế chuyên nghiệp, SEO tốt để hiểu rõ giá trị của hệ thống và đăng ký sử dụng.*
- **Tasks:**
  - [B] [Research] Nghiên cứu: Cách cấu hình thẻ SEO chuẩn để share link lên Facebook/Zalo đẹp. Viết `SEO_RESEARCH.md`. (1.5h)
  - [B] [FE] Vẽ cái tấm biển quảng cáo to đùng ở trên cùng, chèn câu slogan ngầu. (2h)
  - [B] [FE] Làm 3 cái khung giới thiệu mấy tính năng đỉnh cao. (1.5h)
  - [B] [FE] Chăm chút cái chân trang (Footer), nhét tên thành viên nhóm vô. (1h)
  - [B] [FE] Thêm mấy cái thẻ SEO, ảnh bìa để lúc gửi link có hình xịn. (1.5h)
  - [D] [DevOps] Convert đống ảnh thành định dạng WebP cho nó tải lẹ. (1h)
  - [B] [FE] Làm mấy cái hiệu ứng lăn chuột xuống thì hình trượt lên. (2h)
  - [B] [FE] Làm luôn trang lỗi 404 (Không thấy trang) kèm hình con cú khóc lóc. (1.5h)
  - [D] [QA] Đo điểm Google Lighthouse xem có xanh lét trên 90 điểm không. (2h)
  - [D] [Management] Review PR: Kéo landing page tĩnh của [B] về, check kỹ thẻ SEO và ảnh đã nén chưa rồi Merge. (1.5h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Khối Hero Banner thiết kế ấn tượng với Typography hiện đại, câu slogan thương hiệu và nút kêu gọi hành động (CTA) "Học thử ngay".
  - Giới thiệu trực quan 3 tính năng đột phá (Socratic AI, OCR giải bài, Theo dõi tiến độ) và phần Footer chứa đầy đủ thông tin nhóm.
  - Tối ưu SEO toàn diện: Cấu hình đầy đủ thẻ meta Title, Description và Open Graph (Facebook/Zalo thumbnail 1200x630px).
  - Toàn bộ hình ảnh tài nguyên chuyển đổi sang WebP (< 200KB/ảnh), hiệu ứng cuộn trang mượt mà và trang 404 tùy biến hoạt động tốt.
  - Điểm số Google Lighthouse trên môi trường Production đạt mức xanh lá (>= 90 điểm) cho tất cả các hạng mục hiệu năng và SEO.

### US 7.2: Tìm diệt Bug, dọn dẹp hệ thống chuẩn bị nghiệm thu
*Mô tả: Là một Kỹ sư QA, tôi muốn kiểm thử toàn diện hệ thống và khắc phục tất cả các lỗi còn tồn đọng để đảm bảo sản phẩm hoạt động trơn tru khi demo.*
- **Tasks:**
  - [All] [QA] Viết 30 kịch bản phá app, huy động cả team vô đập liên tục xem có lỗi không. (3h)
  - [B] [FE] Lỡ database ngủ đứt bóng thì hiện ra trang báo lỗi tử tế. (1.5h)
  - [A] [BE] Cài chống ddos, giới hạn mỗi người được chat bao nhiêu câu mỗi phút. (2h)
  - [B] [DevOps] Quét sạch sẽ toàn bộ project, xóa mấy dòng `console.log`. (1.5h)
  - [A] [BE] Dọn dẹp lại code lấy dữ liệu, đừng để lấy lố mật khẩu ra. (1.5h)
  - [D] [QA] Bơm thử mã độc `<script>` vô chỗ chat xem có bị popup mã độc lên không. (2h)
  - [B] [FE] Sửa 5 lỗi giao diện to nhất (chữ rớt, đè lên nhau). (2.5h)
  - [A] [BE] Sửa 5 lỗi logic to nhất (đăng xuất chưa hết, nhảy lộn bài). (2.5h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Hệ thống vượt qua bảng kiểm thử 30 kịch bản phá app (Edge cases) mà không phát sinh hiện tượng crash server.
  - Màn hình Error Boundary (500) hiển thị lịch sự khi có sự cố hệ thống, kèm nút bấm hỗ trợ người dùng thử lại.
  - Middleware Rate Limiting hoạt động chính xác (tối đa 20 req/phút/IP), ngăn chặn hiệu quả hành vi spam hoặc tấn công từ chối dịch vụ.
  - Kiểm thử bảo mật thành công: Chống mã độc XSS trong khung chat, mã nguồn dọn sạch `console.log`, và loại bỏ hoàn toàn password hash khỏi API.
  - Khắc phục triệt để ít nhất 5 lỗi giao diện nghiêm trọng và 5 lỗi logic nghiệp vụ cốt lõi trước ngày nghiệm thu.

### US 7.3: Viết tài liệu báo cáo & Đóng gói sản phẩm
*Mô tả: Là một Thành viên dự án, tôi muốn dọn dẹp dữ liệu rác, tối ưu mã nguồn và chuẩn bị video/tài liệu báo cáo để hoàn tất quá trình nghiệm thu môn học.*
- **Tasks:**
  - [D] [Database] Lôi database production ra, quét xóa hết mấy tài khoản rác đã test. (1.5h)
  - [D] [Database] Lấy một bản sao lưu offline của database phòng hờ. (1h)
  - [D] [DevOps] Lướt lại lịch sử Git xem có vô tình đẩy mã bí mật lên không. (1.5h)
  - [C] [Document] Chăm chút lại file README.md, chèn mấy cái khiên (badge). (2h)
  - [B] [Document] Chụp mấy tấm ảnh screenshot cực nét để kẹp vào báo cáo. (2h)
  - [C] [Document] Soạn kịch bản 5 phút để đọc lồng tiếng cho video demo. (1.5h)
  - [B] [QA] Vừa quay màn hình vừa thao tác các luồng xịn nhất của app. (2h)
  - [B] [Document] Ném vô Capcut ghép nhạc, chèn phụ đề, nén lại up lên Youtube. (2.5h)
  - [All] [Management] Cả nhóm đi ăn ốc ăn mừng hoàn thành 7 Sprint sứt đầu mẻ trán. (3h)
- **Tiêu chí chấp nhận (Acceptance Criteria):**
  - Database Production được dọn sạch các tài khoản thử nghiệm và dữ liệu rác, đồng thời có bản sao lưu offline an toàn.
  - Toàn bộ lịch sử Git commit được quét sạch sẽ, xác nhận không còn bất kỳ API Key, Secret Token hay thông tin nhạy cảm nào.
  - File `README.md` tại thư mục gốc được trang bị đầy đủ các Badge trạng thái, tài liệu hướng dẫn chạy dự án và sơ đồ kiến trúc.
  - Bộ ảnh chụp màn hình độ phân giải cao và Video Demo 5 phút (có lồng tiếng, phụ đề tiếng Việt) sẵn sàng phục vụ trình chiếu.
  - Toàn bộ sản phẩm và tài liệu 7 Sprint được đóng gói hoàn chỉnh, sẵn sàng cho buổi bảo vệ đồ án tốt nghiệp Capstone.
