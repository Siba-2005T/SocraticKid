# Hướng dẫn chi tiết: US 2.6 - Thiết kế và dựng khung giao diện cơ bản

## Mục tiêu
Xây dựng các trang tĩnh cơ bản cho website: Trang Đăng nhập, Trang chủ (Landing page) và Trang Khách (Guest) thân thiện và dễ sử dụng.

## Hướng dẫn chi tiết từng Task

### 1. [B] Lên ý tưởng và thiết kế (Figma/Sketch) cho trang Đăng nhập / Đăng ký.
- **Bước 1:** Tạo file Figma dự án mới.
- **Bước 2:** Thiết kế form UI Đăng nhập/Đăng ký đơn giản (Logo, ô Email, ô Password, nút Submit).
- **Bước 3:** Chú ý các trạng thái Hover, Active, và báo lỗi (Error state).
- **Tiêu chí hoàn thành (DoD):** Có bản vẽ thiết kế (Mockup/Wireframe) đầy đủ UI/UX cho màn hình Authentication.

### 2. [B] Lên ý tưởng và thiết kế cho Trang chủ (Landing page) và Trang Khách (Guest).
- **Bước 1:** Thiết kế 1 Landing page gồm: Hero Section (Tiêu đề lớn, nút Call to action), Features (Giới thiệu tính năng), và Footer.
- **Bước 2:** Thiết kế Trang Khách: Giao diện yêu cầu người dùng chọn Khối lớp trước khi được chat thử nghiệm (Giao diện thẻ grid).
- **Bước 3:** Đảm bảo sử dụng màu sắc, typography đồng nhất (Design system nhỏ).
- **Tiêu chí hoàn thành (DoD):** Figma có thiết kế hoàn chỉnh Layout Desktop cho Trang chủ và Trang khách.

### 3. [B] Code giao diện trang Đăng nhập / Đăng ký bằng Next.js và Tailwind CSS.
- **Bước 1:** Tạo page `app/login/page.tsx` và `app/register/page.tsx` trong thư mục Next.js.
- **Bước 2:** Sử dụng Tailwind CSS để style các thẻ `input`, `button` giống Figma.
- **Bước 3:** Tách các component dùng chung ra file riêng (như `InputComponent.tsx`, `ButtonComponent.tsx`).
- **Tiêu chí hoàn thành (DoD):** Giao diện chạy mượt trên Localhost, các component HTML tuân theo đúng bản vẽ Figma.

### 4. [B] Code giao diện Trang chủ tĩnh (giới thiệu tính năng, footer).
- **Bước 1:** Xóa boilerplate code ở `app/page.tsx` (trang chủ mặc định của Next.js).
- **Bước 2:** Dựng các section HTML theo thiết kế Landing page.
- **Bước 3:** Chèn hình ảnh tĩnh, SVG bằng component `<Image />` của Next.js để tối ưu load.
- **Tiêu chí hoàn thành (DoD):** Code HTML/CSS trang chủ tĩnh không báo lỗi Warning trong Terminal Next.js.

### 5. [B] Code giao diện Trang Khách (cảnh báo chưa đăng nhập, chọn khối lớp).
- **Bước 1:** Tạo route `app/guest/page.tsx`.
- **Bước 2:** Tạo UI bảng chọn khối lớp (từ Lớp 1 - 12). Khi người dùng click, lưu state (dùng `useState` hoặc Context).
- **Bước 3:** Thêm thông báo cảnh báo (Banner nhỏ ở top) ghi chú "Bạn đang dùng thử, hãy đăng nhập để lưu trữ".
- **Tiêu chí hoàn thành (DoD):** UI hiển thị chuẩn chỉ, thao tác chọn khối lớp ăn trạng thái (State thay đổi).

### 6. [B] Ráp API Login vào giao diện Đăng nhập vừa code xong để test thực tế.
- **Bước 1:** Viết hàm xử lý form `onSubmit`.
- **Bước 2:** Gọi API auth của Backend (viết ở Sprint 1) bằng `fetch` hoặc `axios`. Truyền Email, Password.
- **Bước 3:** Xử lý kết quả trả về: Báo lỗi nếu sai pass, lưu token (cookie/localStorage) nếu thành công, sau đó redirect về Dashboard.
- **Tiêu chí hoàn thành (DoD):** Test thực tế đăng nhập thành công với acc tạo từ Sprint 1, luồng điều hướng hoạt động tốt.

### 7. [B] Responsive: Chỉnh CSS để các trang này hiển thị đẹp trên điện thoại.
- **Bước 1:** Bật chế độ Device Toolbar trên Chrome DevTools.
- **Bước 2:** Sử dụng các class responsive của Tailwind (VD: `md:flex`, `lg:w-1/2`, `w-full`).
- **Bước 3:** Đảm bảo form trên mobile không bị cắt lẹm, các nút bấm có đủ khoảng trống cảm ứng (Touch target >= 44px).
- **Tiêu chí hoàn thành (DoD):** Trải nghiệm UI trên khổ dọc Mobile không bị cuộn ngang (No horizontal scroll).

### 8. [D] Review toàn bộ giao diện 3 trang này xem có lỗi CSS hay bể layout không.
- **Bước 1:** Dev [D] kéo code về, chạy `npm run dev`.
- **Bước 2:** Mở web trên nhiều trình duyệt khác nhau (Chrome, Safari, Firefox).
- **Bước 3:** Note lại các bug giao diện vào Issue tracking (Jira/Github Issues) để [B] sửa.
- **Tiêu chí hoàn thành (DoD):** Toàn bộ các bug UI nghiêm trọng liên quan CSS đã được bắt và fix.

### 9. [D] Cấu hình Vercel tự động Deploy Frontend mỗi khi có PR mới để test giao diện.
- **Bước 1:** Đăng nhập Vercel, liên kết repository SocraticKid.
- **Bước 2:** Cấu hình Preview Deployments (Mỗi nhánh/PR tạo một đường link riêng).
- **Bước 3:** Cài đặt các biến môi trường (Environment variables) trên Vercel giống ở local.
- **Tiêu chí hoàn thành (DoD):** PR mới có đính kèm một URL preview hoạt động trên Vercel.

### 10. [D] Review PR: Kéo nhánh UI của [B] về máy chạy thử mượt mà trên mobile chưa rồi mới Merge.
- **Bước 1:** Test đường link preview Vercel sinh ra từ PR của [B].
- **Bước 2:** Mở link preview đó trên điện thoại thật để đánh giá trải nghiệm vuốt, chạm.
- **Bước 3:** Nếu mọi thứ mượt mà, Approve PR và Merge vào nhánh chính.
- **Tiêu chí hoàn thành (DoD):** Giao diện Frontend được approve và merge an toàn vào Repository.

## Tiêu chí chấp nhận (Acceptance Criteria)

- Hoàn thành thiết kế (Figma/Sketch) trực quan, có tính thẩm mỹ và đồng nhất (Design system cơ bản) cho cả 3 trang.
- Frontend code bằng Next.js + Tailwind CSS hiển thị giống thiết kế (pixel-perfect ở mức tương đối).
- Form Đăng nhập gọi API Backend thành công, lưu token đúng chuẩn và điều hướng mượt mà.
- Giao diện Responsive 100%, không bị vỡ layout hay lỗi cuộn ngang trên thiết bị di động (mobile/tablet).
- Tích hợp Vercel CI/CD thành công, tự động sinh link Preview mỗi khi có Pull Request mới.
