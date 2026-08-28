# Kế Hoạch 13 Sprint Dự Án SocraticKid (Chuẩn Jira/Agile)

Toàn bộ các User Story (US) dưới đây được thiết kế để bao hàm khối lượng công việc lớn (Epic-level), nhằm tạo điều kiện cho team 4 người có thể chẻ nhỏ thành 8-12 Task/Sub-task (mỗi task từ 2 - 4 giờ) trong một Sprint.

---

## Sprint 1: Khởi tạo, Quy trình & Hạ tầng cốt lõi
**Thời gian:** 27-Aug-2026 đến 04-Sep-2026 (9 days)

### US1.1: Thiết lập quy trình quản lý mã nguồn, môi trường Dev và công cụ quản lý dự án
**Mô tả yêu cầu:**
Là một Tech Lead / Scrum Master, tôi muốn thiết lập toàn bộ quy trình, kho lưu trữ và bảng công việc chuẩn chỉnh để 4 thành viên phối hợp mượt mà, không giẫm chân lên nhau.
- **Tasks (8-10 tasks):** 
  - Khởi tạo repo Github/Gitlab, phân quyền Developer cho 4 thành viên.
  - Setup quy trình Git Workflow (tạo nhánh `develop`, bảo vệ nhánh `main`, bắt buộc Approve PR).
  - Khởi tạo bảng Jira/Trello, nạp 13 Sprint backlog và cấu hình cột trạng thái.
  - Tích hợp Webhook Github vào Zalo/Slack để thông báo khi có PR mới.
  - Viết tài liệu `SETUP.md` hướng dẫn cài đặt môi trường (Node 20, Python 3.11).
  - Viết tài liệu `CONTRIBUTING.md` quy định Coding Standard (camelCase, PascalCase).
  - Cấu hình Husky, lint-staged, ESLint, Prettier cho Frontend Next.js.
  - Cấu hình Ruff/Flake8 cho Backend FastAPI.
  - Mỗi thành viên chạy thử 1 luồng: Clone -> Branch -> Commit -> PR -> Merge để nghiệm thu.

**Tiêu chí chấp nhận (AC):**
- AC1: Bảng Kanban có đủ ticket, repo Github được bảo vệ nhánh.
- AC2: Chặn được commit nếu code sai format (Pre-commit hook hoạt động).
- AC3: 4/4 thành viên setup môi trường thành công không lỗi vặt.

### US1.2: Triển khai CI/CD và thiết lập CSDL PostgreSQL
**Mô tả yêu cầu:**
Là một DevOps / Backend Dev, tôi muốn code vừa push lên nhánh main sẽ tự động được Deploy lên Cloud và kết nối ổn định với CSDL để sẵn sàng phát triển tính năng.
- **Tasks (8-10 tasks):**
  - Đăng ký và cấu hình Project trên Vercel cho Frontend.
  - Viết `Dockerfile` và cấu hình Render/Railway cho Backend FastAPI.
  - Đăng ký và tạo Cluster CSDL PostgreSQL trên Neon.tech.
  - Cấu hình bảo mật biến môi trường `.env` trên cả Vercel và Render.
  - Thiết lập SQLAlchemy, Psycopg2 và Prisma để kết nối CSDL từ code.
  - Định nghĩa Schema nền tảng ban đầu (bảng User, Test).
  - Viết script Migration và Seeding 1 vài dòng data mẫu.
  - Viết 1 file Python độc lập (PoC) gọi thử Google Gemini API bằng API Key gốc.
  - Viết 1 route `/health` trên FastAPI để Vercel gọi thử.

**Tiêu chí chấp nhận (AC):**
- AC1: Truy cập URL Vercel và Render đều trả về kết quả trang web/API chạy sống (HTTP 200).
- AC2: DBeaver/TablePlus kết nối được vào CSDL Neon, thấy bảng đã tạo.
- AC3: Tuyệt đối không có mật khẩu CSDL nào bị push lên Github.

---

## Sprint 2: Xác thực & Quản lý người dùng cốt lõi
**Thời gian:** 05-Sep-2026 đến 11-Sep-2026 (7 days)

### US2.1: Tích hợp Đăng nhập Google OAuth, JWT và bảo mật Middleware
**Mô tả yêu cầu:**
Là một người dùng / hệ thống, tôi muốn đăng nhập bằng Google nhanh chóng và mọi API gọi về server đều phải được bảo vệ bằng Token an toàn.
- **Tasks (8-12 tasks):**
  - Lấy Client ID/Secret từ Google Cloud Console.
  - Cấu hình NextAuth.js với Google Provider trên Frontend.
  - Code nút Đăng nhập bằng Google trên trang chủ.
  - Code luồng xử lý JWT Session Callback sau khi đăng nhập thành công.
  - Code Middleware trên Next.js để bảo vệ các trang yêu cầu đăng nhập.
  - Code Middleware trên FastAPI (Backend) để nhận và giải mã Bearer Token JWT.
  - Code cơ chế xử lý lỗi 401 Unauthorized khi Token hết hạn hoặc sai.
  - Tạo luồng Guest Mode (Chat không cần đăng nhập) với Session ID ẩn danh tạo ở LocalStorage.
  - Tích hợp Middleware cho phép Guest đi qua route Chat nhưng chặn ở trang Profile.

**Tiêu chí chấp nhận (AC):**
- AC1: Bấm "Đăng nhập Google" ra đúng popup Google, cấp quyền xong tự động redirect về trang chủ và hiện Avatar.
- AC2: API Backend gọi từ Postman không có Token sẽ bị báo lỗi 401.

### US2.2: Quản lý hồ sơ (Profile) và đồng bộ User Database
**Mô tả yêu cầu:**
Là một người dùng, tôi muốn hệ thống lưu trữ thông tin của tôi và tôi có thể tùy chỉnh lớp học để AI hiểu trình độ của tôi.
- **Tasks (8-10 tasks):**
  - Viết callback NextAuth insert/update thông tin User vào PostgreSQL khi đăng nhập.
  - Cập nhật Schema Database bổ sung thuộc tính Role (Student, Parent, Admin).
  - Thiết kế UI trang Profile (Avatar, Tên, Email readonly, Role).
  - Xây dựng tính năng Liên kết tài khoản: Phụ huynh nhập mã liên kết (Link Code) để kết nối với tài khoản Học sinh.
  - Xây dựng component Dropdown chọn Lớp học (Lớp 4 -> Lớp 9) cho Học sinh.
  - Viết API PATCH `/api/user/grade` cập nhật khối lớp.
  - Tích hợp gọi API từ Frontend kèm Toast Notification (Thành công/Thất bại).
  - Test kịch bản: Nhập sai mã liên kết, hoặc một phụ huynh liên kết nhiều học sinh để kiểm tra tính ràng buộc.
  - Đảm bảo Navbar luôn hiển thị Avatar Google và bấm vào có menu Dropdown (Trang cá nhân, Đăng xuất).
  - Code tính năng Đăng xuất và xóa Session.

**Tiêu chí chấp nhận (AC):**
- AC1: Đăng nhập lần 2 bằng cùng tài khoản không tạo thêm record trong DB.
- AC2: Cập nhật "Lớp 6" -> load lại trang Profile vẫn giữ nguyên "Lớp 6".

---

## Sprint 3: Xây dựng Nền tảng UI/UX & Layout ứng dụng
**Thời gian:** 12-Sep-2026 đến 18-Sep-2026 (7 days)

### US3.1: Thiết lập Design System, Layout 3 vùng và Responsive
**Mô tả yêu cầu:**
Là một người dùng, tôi muốn màn hình được bố cục chuyên nghiệp, màu sắc chuẩn nhận diện thương hiệu và sử dụng tốt trên cả điện thoại.
- **Tasks (8-10 tasks):**
  - Thống nhất bảng màu (Primary, Secondary, Background) và khai báo vào `tailwind.config.ts`.
  - Import và cấu hình font chữ (Google Fonts - Inter/Roboto).
  - Xây dựng file `layout.tsx` chính áp dụng CSS Grid chia 3 vùng (Header, Sidebar, Main Chat).
  - Đảm bảo Body không có cuộn dọc/ngang dư thừa (`h-screen`, `overflow-hidden`).
  - Xây dựng Component Nút bấm (Button) tái sử dụng với hiệu ứng hover/active.
  - Xây dựng logic Sidebar cho PC (Luôn mở) và Mobile (Icon Hamburger).
  - Thêm hiệu ứng trượt (Slide-in) cho Sidebar khi mở trên Mobile.
  - Tinh chỉnh Padding/Margin toàn màn hình để tối ưu không gian hiển thị trên mobile.

**Tiêu chí chấp nhận (AC):**
- AC1: Giao diện không bị vỡ vạc khi kéo co giãn màn hình trình duyệt.
- AC2: Màu sắc đồng nhất, gọi class Tailwind bằng biến (vd: `bg-primary`) hoạt động.

### US3.2: Xây dựng Khung Chat cơ bản & Input Box thông minh
**Mô tả yêu cầu:**
Là một người dùng, tôi muốn có một khung nhắn tin rộng rãi, tự co giãn khi gõ dài và tự động cuộn xuống khi có tin mới.
- **Tasks (8-10 tasks):**
  - Xây dựng component danh sách hiển thị mảng text tin nhắn cơ bản.
  - Code hàm Auto-scroll, tự động bắt bottom div khi mảng tin nhắn có phần tử mới.
  - Xây dựng component Input Box (TextArea có bo tròn).
  - Xử lý sự kiện bàn phím: Enter để Gửi, Shift+Enter để xuống dòng.
  - Code logic Auto-resize chiều cao của TextArea khi người dùng xuống dòng (giới hạn max-height 200px).
  - Xử lý state Disable/Loading cho nút Gửi khi đang chờ AI phản hồi.
  - Ngăn chặn việc bấm nút Gửi liên tục (Debounce/Throttle) hoặc khi ô input chỉ chứa dấu cách (Space).

**Tiêu chí chấp nhận (AC):**
- AC1: Khung chat nhập text cao dần lên theo số dòng, quá 200px thì xuất hiện scrollbar trong ô text.
- AC2: Tin nhắn thêm vào mảng thì màn hình lập tức cuộn xuống dòng cuối cùng không bị giật.

---

## Sprint 4: Render Markdown, Toán học & Bong bóng Chat
**Thời gian:** 19-Sep-2026 đến 25-Sep-2026 (7 days)

### US4.1: Tích hợp trình render Markdown và công thức Toán (Latex)
**Mô tả yêu cầu:**
Là một học sinh, tôi muốn xem các phép tính toán học và văn bản in đậm, gạch đầu dòng do AI gửi về một cách trực quan, đẹp mắt.
- **Tasks (8-12 tasks):**
  - Cài đặt và cấu hình thư viện `react-markdown`.
  - Tích hợp plugin `remark-math` và `rehype-katex` để render công thức Latex.
  - Import bộ CSS của Katex vào dự án để hiển thị đúng format toán học.
  - Viết component wrapper bọc đoạn text markdown để xử lý an toàn (sanitize chống XSS).
  - Tùy chỉnh CSS cho các thẻ HTML sinh ra từ Markdown (h1, h2, ul, li, blockquote) để phù hợp Design System.
  - Test với các đoạn văn bản dài có cả đoạn code block và công thức phân số phức tạp.
  - Đảm bảo text không bị tràn ra ngoài (word-wrap/break-word) trên màn hình mobile.

**Tiêu chí chấp nhận (AC):**
- AC1: Dòng `**In đậm**` hoặc `\(x^2 + 1\)` do AI trả về phải được biến đổi thành chữ in đậm và công thức chuẩn.

### US4.2: Xây dựng hệ thống bong bóng (Chat Bubbles) hoàn chỉnh
**Mô tả yêu cầu:**
Là một người dùng, tôi muốn dễ dàng phân biệt đâu là tin nhắn của tôi, đâu là tin nhắn của AI thông qua thiết kế bong bóng.
- **Tasks (8-10 tasks):**
  - Vẽ giao diện Chat Bubble của User (Nằm bên phải, nền xanh, chữ trắng).
  - Vẽ giao diện Chat Bubble của AI (Nằm bên trái, nền xám nhạt, có avatar cú mèo).
  - Xử lý UI mũi tên (Tail) ở góc bong bóng cho tự nhiên.
  - Code hiệu ứng hiển thị dần dần khi tin nhắn AI được render.
  - Xử lý khoảng cách margin dọc giữa các tin nhắn liên tiếp của cùng 1 người gửi (gom nhóm gọn gàng).
  - Bổ sung timestamp (thời gian gửi) nhỏ dưới góc bong bóng.
  - Tối ưu hiển thị bong bóng trên Mobile (bóp hẹp max-width để không dính lề).

**Tiêu chí chấp nhận (AC):**
- AC1: Nhìn lướt qua nhận diện được ngay cấu trúc đoạn hội thoại (trái/phải màu sắc tương phản tốt).

---

## Sprint 5: Tích hợp Core AI & Cấu trúc Orchestrator
**Thời gian:** 26-Sep-2026 đến 02-Oct-2026 (7 days)

### US5.1: Thiết lập SDK Gemini và kết nối End-to-End
**Mô tả yêu cầu:**
Là một AI Dev / Frontend Dev, tôi muốn kết nối hệ thống xuyên suốt từ nút "Gửi" trên trình duyệt, thông qua proxy Next.js, đến FastAPI và tới Google Gemini, sau đó trả ngược kết quả về.
- **Tasks (8-12 tasks):**
  - Cài đặt SDK `google-genai` trong Backend FastAPI.
  - Thiết lập model `gemini-1.5-pro` (hoặc `flash-lite`) với parameters (temperature, max_tokens) chuẩn.
  - Viết hàm gọi API đồng bộ bọc trong ThreadPool (`asyncio.to_thread`) để không block FastAPI.
  - Xây dựng Next.js API Route Proxy (`/api/proxy/tutor`) chuyển tiếp request kèm header User.
  - Xử lý timeout 58s trên Vercel để tránh việc bị ép đóng kết nối.
  - Viết logic Frontend gọi Fetch API lên Proxy, đẩy state `isTyping = true`.
  - Xử lý bắt lỗi (Try-Catch) nếu AI sập/Timeout, hiển thị Toast hoặc tin nhắn lỗi giả lập báo cho User.
  - Xử lý Append tin nhắn trả về vào mảng state hiện tại.

**Tiêu chí chấp nhận (AC):**
- AC1: Bấm nút Gửi -> Sau khoảng 5-10s, chữ của AI Gemini thực sự xuất hiện trên màn hình.
- AC2: Báo lỗi "Mạng chậm/Timeout" rõ ràng thay vì loading vĩnh viễn nếu đứt cáp.

### US5.2: Phát triển Hệ thống Orchestrator (Bóc tách ý định)
**Mô tả yêu cầu:**
Là một AI, tôi cần phân tích câu nói của học sinh để biết nên hành xử như thế nào (Giải toán, Nhắc nhở, hay Chào hỏi).
- **Tasks (8-10 tasks):**
  - Thiết kế bộ Prompt cho Agent Orchestrator.
  - Xây dựng logic buộc Orchestrator xuất ra định dạng JSON tĩnh (không markdown).
  - Định nghĩa 5 vai trò cố định: `SCAFFOLDING`, `MISCONCEPTION`, `REFLECTION`, `KNOWLEDGE_TRACING`, `SAFETY`.
  - Cấu hình Prompt ép buộc Orchestrator phải tự "nháp ngầm" giải toán trước khi phân loại.
  - Bổ sung tham số Context (Đề bài/Đáp án) truyền vào cho Orchestrator để tăng độ chính xác.
  - Xử lý ngoại lệ: Nếu Orchestrator LLM lỗi, fallback về mặc định là `SCAFFOLDING`.
  - Viết 20 Test case giả lập để kiểm tra khả năng route chuẩn của Orchestrator.

**Tiêu chí chấp nhận (AC):**
- AC1: LLM luôn xuất trả JSON hợp lệ. Hỏi nhảm nhí -> Route vào `SAFETY`.

---

## Sprint 6: Multi-Agent System (Sư phạm Socratic)
**Thời gian:** 03-Oct-2026 đến 09-Oct-2026 (7 days)

### US6.1: Phát triển Solver Agent (Gia sư Socratic)
**Mô tả yêu cầu:**
Là một Gia sư AI, tôi cần dẫn dắt học sinh từng bước nhỏ, tuyệt đối không được giải bài hộ hay đưa ra đáp án trực tiếp.
- **Tasks (8-12 tasks):**
  - Viết hàm `build_specialized_agent_prompt` dùng chung cho 5 loại Agent.
  - Cấu hình chỉ thị cấm (Negative Prompt) cực mạnh: CẤM nói đáp án, CẤM tính giùm bước trung gian.
  - Cấu hình Agent `MISCONCEPTION`: Chỉ ra vị trí sai, không nói kết quả đúng.
  - Cấu hình Agent `SCAFFOLDING`: Chia nhỏ câu hỏi, gợi ý từng bước.
  - Cấu hình Agent `REFLECTION`: Ép học sinh tự giải thích lại lời giải.
  - Ép LLM điền vào biến `internal_scratchpad` để tư duy trước khi sinh `draft_response`.
  - Trích xuất biến `knowledge_level_estimate` từ phản hồi của Agent để lưu DB.

**Tiêu chí chấp nhận (AC):**
- AC1: Gửi 1 câu hỏi toán hoàn chỉnh, AI phản hồi bằng 1 câu gợi ý chứ không đưa ra số kết quả.

### US6.2: Phát triển Reviewer Agent (Kiểm duyệt vòng lặp)
**Mô tả yêu cầu:**
Là một Giám thị, tôi muốn quét lại câu trả lời của Solver, nếu phát hiện lỡ mồm lộ đáp án thì bắt Solver viết lại ngay.
- **Tasks (8-12 tasks):**
  - Thiết kế Prompt cho Reviewer, định nghĩa thang điểm `confidence_score` (0.0 -> 1.0).
  - Đưa ra các barem trừ điểm (Lộ đáp án = -0.7, Quá dài = -0.3).
  - Viết vòng lặp While (MAX_RETRIES = 3) trên FastAPI.
  - Nếu Reviewer trả về điểm < 0.8 (REJECT), lấy `reject_reason` nhồi ngược lại vào Prompt của Solver để sinh lại.
  - Thiết lập Fallback an toàn nếu lặp 3 vòng vẫn hỏng thì trả về câu: "Thầy đang nghĩ thêm...".
  - Code cơ chế Anti-Gaslighting cho Reviewer (Nếu học sinh đã tự tính đúng thì được quyền nhắc lại đáp án đó, cấp PASS).
  - Viết log print ra console để Dev dễ theo dõi quá trình nhảy ping-pong giữa Solver và Reviewer.

**Tiêu chí chấp nhận (AC):**
- AC1: Cố tình viết Prompt cho Solver tồi để lộ đáp án -> Vòng lặp Reviewer bắt được và ép sinh lại thành công.

---

## Sprint 7: Quản lý Phiên học & Persistent State
**Thời gian:** 10-Oct-2026 đến 16-Oct-2026 (7 days)

### US7.1: Thiết kế CRUD Lịch sử ChatSession & ChatMessage
**Mô tả yêu cầu:**
Là một hệ thống, tôi muốn lưu trữ lại toàn bộ nội dung từng phiên chat của học sinh để dùng cho máy học hoặc xem lại sau này.
- **Tasks (8-10 tasks):**
  - Tạo Prisma model/Schema SQL cho `ChatSession` (ID, UserId, Title, isCompleted, Pinned).
  - Tạo model `ChatMessage` (ID, SessionId, Sender, Text, Status, Attachment).
  - Code API POST `/api/session` để tạo một phiên học mới rỗng.
  - Code API PATCH `/api/session` nhận mảng tin nhắn và Bulk Insert vào CSDL.
  - Code API GET `/api/session/{id}` query lấy list messages dựa vào ID.
  - Đảm bảo khóa ngoại liên kết (Cascade delete) nếu User bị xóa.
  - Gắn Middleware bảo mật: Chỉ User tạo ra Session đó mới có quyền xem và sửa.

**Tiêu chí chấp nhận (AC):**
- AC1: API GET trả về chuẩn cấu trúc mảng JSON các tin nhắn cũ. Dữ liệu ghi xuống DB thành công.

### US7.2: Sidebar quản lý hành trình học tập
**Mô tả yêu cầu:**
Là một học sinh, tôi muốn bắt đầu bài học mới, lưu tự động, và lật lại bài ngày hôm qua trong Sidebar.
- **Tasks (8-12 tasks):**
  - Xây dựng giao diện danh sách Item trong Sidebar.
  - Nút "Chat Mới" gọi API tạo Session, clear mảng tin nhắn hiện tại, đổi URL browser.
  - Lắng nghe sự kiện (useEffect): Khi mảng tin nhắn thay đổi và AI nói xong, tự động gọi API PATCH lưu ngầm.
  - Xử lý hàm GET danh sách Session đổ ra Sidebar (lọc theo UserId, mới nhất lên đầu).
  - Code logic chuyển trang: Bấm vào 1 item cũ trên Sidebar, đổi URL, fetch lịch sử, đổ vào mảng Chat hiện tại.
  - Xử lý Race Condition: Ngăn chặn lỗi trộn tin nhắn khi bấm liên tục vào 2-3 Session khác nhau.
  - Bổ sung hiệu ứng skeleton loading trên Sidebar lúc đang chờ fetch data.

**Tiêu chí chấp nhận (AC):**
- AC1: Chat xong F5 trình duyệt, nội dung chat vẫn còn nguyên. 
- AC2: Mở bài A rồi bấm sang bài B, giao diện tải chính xác nội dung của bài B.

---

## Sprint 8: Quản lý Nâng cao Phiên Chat
**Thời gian:** 17-Oct-2026 đến 23-Oct-2026 (7 days)

### US8.1: Tương tác quản lý phiên (Đổi tên, Ghim, Xóa, Modal Xác nhận)
**Mô tả yêu cầu:**
Là một học sinh, tôi muốn dọn dẹp Sidebar bằng cách xóa các đoạn chat nháp, đổi tên cho dễ nhớ và ghim bài quan trọng.
- **Tasks (8-12 tasks):**
  - Thiết kế Component Modal Xác nhận xài chung (dùng cho hành động nguy hiểm như Xóa).
  - Code tính năng Đổi tên (Rename): Đổi text thành ô `<input>`, gửi API PATCH, cập nhật list.
  - Code tính năng Ghim (Pin): Gọi API PATCH `isPinned`, chia Sidebar làm 2 khu vực Pinned và Recent.
  - Code tính năng Xóa (Delete): Hiện Modal xác nhận, gọi DELETE API, gỡ item khỏi giao diện.
  - Code luồng điều hướng: Nếu đang xem bài A mà bấm Xóa bài A -> đá về màn hình Chat Mới rỗng.
  - Thêm hiệu ứng Toast (Success/Error) cho tất cả các thao tác trên.

**Tiêu chí chấp nhận (AC):**
- AC1: Bài được ghim luôn nhảy lên khu vực trên cùng.
- AC2: Đổi tên thành công ngay lập tức không cần F5. Xóa triệt để mất khỏi DB.

### US8.2: Tái cấu trúc Global State (Zustand)
**Mô tả yêu cầu:**
Là một Dev, tôi muốn cấu trúc code frontend sạch hơn bằng Global State để truyền dữ liệu dễ dàng giữa Sidebar và Khung Chat mà không bị rối Props (Props Drilling).
- **Tasks (8-10 tasks):**
  - Cài đặt thư viện `zustand`.
  - Xây dựng Store quản lý mảng `chatHistory`.
  - Xây dựng Store quản lý `currentSessionId`, trạng thái `isSidebarOpen`, `isTyping`.
  - Gỡ bỏ các hàm truyền Props lồng nhau phức tạp từ `layout` -> `page` -> `chat`.
  - Đảm bảo component chỉ render lại (re-render) khi state cần thiết thay đổi.
  - Test hồi quy toàn bộ chức năng chat, lưu, tải cũ xem có bị gãy sau khi refactor không.

**Tiêu chí chấp nhận (AC):**
- AC1: Code sạch sẽ hơn, các chức năng duy trì hoạt động bình thường, tốc độ UI mượt mà.

---

## Sprint 9: Đa phương tiện & Xử lý Hình ảnh
**Thời gian:** 24-Oct-2026 đến 30-Oct-2026 (7 days)

### US9.1: Xây dựng UI Upload ảnh và API lưu Cloud
**Mô tả yêu cầu:**
Là một học sinh, tôi muốn đính kèm ảnh bài toán để không phải gõ tay công thức dài dòng.
- **Tasks (8-12 tasks):**
  - Thêm Icon Kẹp ghim vào Input Box, kích hoạt mở file chọn `.jpg, .png`.
  - Code Client-side nén/resize ảnh bằng Canvas (thu nhỏ cạnh max 1024px) để tiết kiệm băng thông.
  - Hiện Thumbnail ảnh nhỏ kèm dấu X đỏ để hủy upload trên thanh Input.
  - Đăng ký AWS S3 hoặc Cloudinary và lấy API keys.
  - Viết API Backend nhận file Base64, upload lên Cloud, lấy link URL công khai về.
  - Update Database Schema lưu `attachmentUrl` và `attachmentType` cho `ChatMessage`.
  - Bổ sung UI trên Chat Bubble để hiển thị thẻ `<img>` bo góc đẹp mắt nếu tin nhắn có ảnh.

**Tiêu chí chấp nhận (AC):**
- AC1: Ảnh tải lên Cloud thành công, trả về link, hiện gọn gàng trong Bong bóng chat.
- AC2: File ảnh gốc 5MB bị nén xuống dưới 500KB trước khi bắn API.

### US9.2: Đưa hình ảnh vào luồng Agent Prompt (Multimodal OCR)
**Mô tả yêu cầu:**
Là một AI Dev, tôi muốn mô hình ngôn ngữ lớn (Gemini) "nhìn" thấy hình ảnh để hiểu được đề bài học sinh chụp.
- **Tasks (8-10 tasks):**
  - Cấu hình lại hàm `_call_llm` để chấp nhận mảng `parts` chứa cả Text và Hình (Inline Data Mime Type).
  - Tinh chỉnh Prompt của Orchestrator để nó đọc nội dung hình và phân loại đúng.
  - Tinh chỉnh Prompt của Specialized Agent để nó dùng nội dung OCR từ hình làm context giải bài.
  - Hạn chế truyền ảnh vào các vòng lặp Reviewer (chỉ truyền ở vòng 1) để tiết kiệm Token/Cost.
  - Xử lý timeout kéo dài hơn cho các Request có đính kèm ảnh vì AI xử lý ảnh mất nhiều thời gian hơn.
  - Test kịch bản: Ảnh chứa đề toán + Text: "Thầy giải đoạn này".

**Tiêu chí chấp nhận (AC):**
- AC1: Học sinh gửi hình chụp đề toán, AI đọc vanh vách và bóc tách được đúng con số trong hình.

---

## Sprint 10: Nâng cấp UI/UX & Hoạt ảnh (Animation)
**Thời gian:** 31-Oct-2026 đến 06-Nov-2026 (7 days)

### US10.1: Phát triển chế độ Dark Mode (Midnight Forest) & Glassmorphism
**Mô tả yêu cầu:**
Là một người dùng, tôi muốn giao diện app ban đêm thật dịu mắt, xịn xò và sang trọng.
- **Tasks (8-10 tasks):**
  - Thiết kế bảng màu Dark Mode (Đen sâu, Xanh ngọc Emerald).
  - Chuyển đổi hàng loạt các class Tailwind thuần (`bg-white`, `text-black`) sang sử dụng biến CSS.
  - Thêm tính năng Toggle Dark/Light Mode lưu state vào LocalStorage.
  - Áp dụng hiệu ứng Glassmorphism (Kính mờ) cho Header và Sidebar bằng thuộc tính `backdrop-blur`.
  - Chỉnh sửa màu sắc Chat Bubbles cho phù hợp tông tối (tránh tương phản chói mắt).
  - Đảm bảo Scrollbar cũng được CSS style lại cho đồng bộ giao diện Dark.

**Tiêu chí chấp nhận (AC):**
- AC1: Bật Dark Mode, toàn bộ ứng dụng chuyển màu chuẩn "Midnight Forest".
- AC2: Chữ dễ đọc, không bị chói, cuộn text đi ngang Header thấy lờ mờ dưới lớp kính.

### US10.2: Tích hợp Linh vật Lottie Animations & Micro-interactions
**Mô tả yêu cầu:**
Là một học sinh, tôi muốn có một Linh vật đồng hành biểu cảm sinh động để không bị chán.
- **Tasks (8-10 tasks):**
  - Tìm/Thiết kế và import các file JSON Lottie Cú mèo (SocraticOwl).
  - Cài đặt thư viện `lottie-react` để render JSON sang SVG mượt mà.
  - Code logic switch state: Trạng thái "Nhàn rỗi" (Thở đều, chớp mắt).
  - Code logic switch state: Trạng thái "Đang suy nghĩ" (Đổ mồ hôi, lật sách) khi `isTyping = true`.
  - Áp dụng Tailwind Transitions (`hover:scale`, `active:scale`) cho các nút bấm chính.
  - Thêm hiệu ứng Confetti (pháo giấy) tung tóe khi học sinh giải đúng 1 bài khó.
  - Tối ưu layout trên Mobile để Linh vật không che lấp chữ hoặc khung nhập liệu.

**Tiêu chí chấp nhận (AC):**
- AC1: Cú mèo chuyển đổi tư thế ngay lập tức khớp với vòng đời gửi tin nhắn (Gửi -> Suy nghĩ -> Trả lời xong -> Nhàn rỗi).
- AC2: Bấm nút có cảm giác vật lý co giãn êm ái, pháo nổ mượt.

---

## Sprint 11: Phản tư, Cảnh báo & Knowledge Tracing
**Thời gian:** 07-Nov-2026 đến 13-Nov-2026 (7 days)

### US11.1: Luồng Phản tư (Reflection) và Cảnh báo lỗi sai
**Mô tả yêu cầu:**
Là một gia sư, tôi muốn có sự thay đổi giao diện ép học sinh nhận ra lỗi sai hoặc nghiêm túc suy nghĩ lại.
- **Tasks (8-10 tasks):**
  - Mapping biến `status` từ API trả về (wrong, hint, reflection_required).
  - Nếu `status = wrong_first_attempt`, đổi màu nền Chat Bubble của AI sang Đỏ Cam nhạt cảnh báo.
  - Nếu `status = reflection_required` (Phản tư), khóa nút Đính kèm hình ảnh ở Input Box.
  - Đổi Placeholder text của Input Box thành "Tại sao em lại ra kết quả đó?".
  - Xây dựng Prompt cho AI phạt học sinh nếu gõ câu trả lời chống đối ("Không biết", "Chịu").
  - Phát triển tính năng Cảnh báo thời gian sử dụng (Screen time limit reminders): Bật popup nhắc học sinh nghỉ ngơi sau 45-60 phút sử dụng liên tục.
  - Test kịch bản: Cố tình cộng sai 1+1=3 để ép hệ thống đổi màu giao diện.
  - Test kịch bản: Giả lập (mock) thời gian trôi qua 60 phút để kích hoạt popup cảnh báo màn hình.

**Tiêu chí chấp nhận (AC):**
- AC1: Trạng thái cảnh báo UI hoạt động đúng theo JSON status do AI trả về. Nút kẹp ghim bị vô hiệu hóa khi bị ép Phản tư.
- AC2: Cảnh báo thời gian hiển thị đúng lịch trình, không làm gián đoạn luồng suy nghĩ.

### US11.2: Phân tích Mức độ nắm vững (Knowledge Level) & Log hành vi
**Mô tả yêu cầu:**
Là một hệ thống, tôi muốn theo dõi ngầm trình độ của học sinh và ghi chép lại mọi "suy nghĩ" của AI để dễ dàng debug chất lượng sư phạm.
- **Tasks (8-10 tasks):**
  - Cấu hình Agent sinh ra thuộc tính `knowledge_level_estimate` (Beginner, Intermediate, Advanced).
  - Cập nhật CSDL, lưu giá trị này vào cột `knowledgeLevel` của ChatSession.
  - Tính toán và lưu trữ Chỉ số độc lập của học sinh (Student Independence metrics) dựa trên tỷ lệ tự giải / yêu cầu gợi ý.
  - Tạo bảng `AgentInternalLog` trong PostgreSQL (lưu AgentRole, Action, Content, Iteration).
  - Viết hàm `_write_log` trong FastAPI, đảm bảo ghi fire-and-forget xuyên suốt quá trình Workflow chạy.
  - Đảm bảo Log ghi cả những lý do Reject của Reviewer và nội dung Scratchpad nháp ngầm.
  - Xây dựng logic cập nhật động, thay đổi xếp hạng (Level) của Session dựa trên diễn biến cuối cùng.
  - Test kịch bản: Hỏi 1 câu tự làm và 1 câu ép AI gợi ý để xem Chỉ số độc lập (Independence) cập nhật chính xác không.

**Tiêu chí chấp nhận (AC):**
- AC1: Log được lưu đầy đủ xuống DB, đọc bằng SQL thấy rõ từng vòng lặp của AI.
- AC2: Mức độ nắm vững được ghi nhận thay đổi khi học sinh trả lời thông minh hơn.

---

## Sprint 12: Admin Dashboard & Quản trị Nội dung
**Thời gian:** 14-Nov-2026 đến 20-Nov-2026 (7 days)

### US12.1: Admin UI: Theo dõi hoạt động Agent & Bằng chứng thực nghiệm
**Mô tả yêu cầu:**
Là một Nhà nghiên cứu / Quản trị viên, tôi muốn Admin UI không chỉ xem biểu đồ mà phải là nơi chứng minh hệ thống Agent thực sự hoạt động. Tôi cần thấy rõ mỗi câu hỏi tốn bao nhiêu request gọi qua lại và lý do Reviewer đánh trượt câu trả lời, để làm bằng chứng thực nghiệm (có số liệu đàng hoàng) chứng minh hệ thống không làm bừa.
- **Tasks (8-12 tasks):**
  - Viết Middleware chặn URL `/admin` chỉ cho phép User có cột `role="ADMIN"` vào.
  - Code layout trang Admin Dashboard riêng biệt (Sidebar dọc xám đen ngầu).
  - Viết API GET tổng quan & Cài đặt thư viện `recharts` vẽ Line Chart truy cập.
  - Xây dựng module Quản lý người dùng (User Management): Cho phép Admin xem danh sách, khóa, hoặc phân quyền tài khoản (Học sinh/Phụ huynh).
  - Xây dựng màn hình "Agent Activity Trace" (Theo dõi Chi tiết Log) cho từng Session.
  - Code logic đếm số lượng Request (vòng lặp): Bóc tách dữ liệu để hiển thị rõ 1 câu hỏi đã tốn bao nhiêu lần gọi AI qua lại.
  - Xây dựng UI làm nổi bật "Lý do Reject" của Reviewer Agent (Ví dụ: highlight viền đỏ nguyên nhân "Lộ đáp án") thay vì chỉ hiện cục JSON khô khan.
  - Thiết kế UI để có thể dễ dàng chụp màn hình làm bằng chứng luận văn (hiển thị đẹp, chuyên nghiệp).
  - Test kịch bản: Admin thực hiện khóa (ban) tài khoản học sinh, sau đó học sinh cố gắng đăng nhập xem có bị chặn không.

**Tiêu chí chấp nhận (AC):**
- AC1: Giao diện xem Log phải hiển thị được con số đếm vòng lặp (Ví dụ: "Tổng số Iterations: 3").
- AC2: Lý do Reviewer reject phải được highlight dễ đọc, nhìn vào biết ngay AI đã bị nhắc nhở lỗi gì.
- AC3: Học sinh bình thường gõ URL `/admin` bị đá văng về trang Home.

### US12.2: Xây dựng Thư viện bài tập (Learning Content CRUD)
**Mô tả yêu cầu:**
Là một Giáo viên, tôi muốn nhập sẵn đề bài vào thư viện để học sinh lấy bấm vào làm ngay không cần copy paste.
- **Tasks (8-10 tasks):**
  - Tạo bảng `LearningContent` (Đề bài, Đáp án chuẩn, Môn học, Khối lớp).
  - Viết bộ API CRUD (Tạo, Sửa, Xóa, Lấy danh sách) cho Admin.
  - Xây dựng Form tạo mới bằng giao diện (Hỗ trợ nhập Markdown/Latex).
  - Cung cấp tính năng Preview (Xem trước đề) lúc tạo trong màn hình Admin.
  - Cập nhật luồng tạo Session ở phía User: Bấm vào 1 Đề bài -> Tự tạo Session đính kèm ID bài đó và AI tự động mở lời trước.

**Tiêu chí chấp nhận (AC):**
- AC1: Lưu bài tập Latex chuẩn. Nút Tạo, Xóa hoạt động ghi DB chính xác.
- AC2: Học sinh chọn bài, AI biết đề là gì mà không cần học sinh phải gõ lại đề.

### US12.3: Giao diện Phụ huynh (Parent Dashboard)
**Mô tả yêu cầu:**
Là một Phụ huynh, tôi muốn theo dõi tiến độ học tập, chỉ số độc lập và xem lịch sử chat của con tôi để biết con đang học như thế nào và có phụ thuộc vào AI không.
- **Tasks (8-10 tasks):**
  - Xây dựng giao diện Parent Dashboard riêng biệt.
  - Viết API GET lấy thống kê tiến độ học tập (Knowledge Tracing reports) của học sinh được liên kết.
  - Hiển thị biểu đồ theo dõi "Chỉ số độc lập" (Student Independence metrics).
  - Cung cấp tính năng xem lại (Read-only) các Session chat của học sinh.
  - Xây dựng tính năng quản lý mã liên kết tài khoản con cái.
  - Test kịch bản: Đăng nhập bằng tài khoản phụ huynh A và xác nhận không thể xem được dữ liệu của con phụ huynh B.

**Tiêu chí chấp nhận (AC):**
- AC1: Phụ huynh chỉ xem được dữ liệu của con mình (dựa vào mã liên kết).
- AC2: Biểu đồ hiển thị trực quan, dễ hiểu tình trạng học tập và độ phụ thuộc AI.

---

## Sprint 13: Tối ưu hóa, Kiểm thử & Triển khai cuối
**Thời gian:** 21-Nov-2026 đến 27-Nov-2026 (7 days)

### US13.1: Thực thi Tối ưu hiệu năng, SEO, Bảo mật & E2E Testing
**Mô tả yêu cầu:**
Là một Tech Lead / Marketer, tôi muốn sản phẩm cuối cùng phải nhanh, chuẩn SEO khi share link và bảo mật không dính lỗi sơ đẳng.
- **Tasks (8-12 tasks):**
  - Đo đạc Google Lighthouse, tối ưu kích thước bundle ảnh/NextJS.
  - Thiết lập Cronjob ping API FastAPI (Render) định kỳ 10 phút 1 lần để chống sập ngủ đông (Cold Start).
  - Viết kịch bản End-to-End manual testing: Cố tình click spam nút gửi, gửi file lạ, mạng lag.
  - Cấu hình thẻ `<title>`, `<meta>`, OpenGraph Image để khi share link lên Zalo/FB hiện ảnh bìa đẹp.
  - Triển khai kỹ thuật ẩn danh và mã hóa dữ liệu cá nhân (Anonymization & Encryption) tuân thủ luật bảo vệ quyền riêng tư (COPPA, GDPR-K).
  - Test kiểm định (Audit): Truy vấn trực tiếp vào Database Production để xác minh thông tin cá nhân (Email, Tên) đã được mã hóa không thể đọc bằng mắt thường.
  - Test bảo mật XSS bằng cách chèn Script mã độc vào Input chat.
  - Test bảo mật CORS để chặn postman/domain lạ móc API.
  - Sửa toàn bộ Bug (Bug fix) phát hiện trong khâu Testing.

**Tiêu chí chấp nhận (AC):**
- AC1: Share link dự án ra Zalo hiện đúng ảnh bìa Rừng đêm. 
- AC2: Lighthouse chấm điểm Performance >= 90 (Xanh lá). Bấm spam không bị sập hay tốn tiền API.

### US13.2: Dọn dẹp dữ liệu, tài liệu hóa và Báo cáo (Launch)
**Mô tả yêu cầu:**
Là một Sinh viên / Product Owner, tôi muốn source code và tài liệu cực kỳ sạch sẽ, hoàn hảo để gửi báo cáo chấm điểm.
- **Tasks (8-10 tasks):**
  - Truy cập DB Production dọn sạch dữ liệu rác, tài khoản test, reset auto-increment.
  - Cập nhật file `README.md` phiên bản cuối: Giới thiệu tính năng, cấu trúc thư mục, ảnh chụp màn hình.
  - Viết hướng dẫn "Cài đặt chạy thử Local" step-by-step cho giám khảo.
  - Gom code xuất file `all_code_contents.md` (nếu cần thiết cho nộp bài).
  - Rà soát xóa toàn bộ biến môi trường/key nội bộ trong lịch sử commit (nếu có vương vãi).
  - Kiểm tra lần cuối đường link Production có hoạt động mượt mà không.
  - Bàn giao, quay Video Demo giới thiệu sản phẩm.

**Tiêu chí chấp nhận (AC):**
- AC1: README đầy đủ, đẹp, có screenshot. File rác test bị xóa sạch khỏi DB Production.
- AC2: Dự án Launch thành công, chạy ổn định trên Cloud.
