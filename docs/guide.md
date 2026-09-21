# 👨‍🏫 Hướng Dẫn Thực Hành: Tạo Tập Dữ Liệu Intent (Dự án Capstone)

Chào em, thầy sẽ hướng dẫn em hoàn thành task tạo dữ liệu huấn luyện cho hệ thống AI Gia sư. Dưới đây là **các bước thực hành chính xác 100%** từ lúc chuẩn bị code, làm task, cho đến lúc đẩy code lên Github.

---

## Phần 1: Chuẩn bị môi trường làm việc (Git Workflow)
Theo quy trình của dự án, trước khi làm bất cứ task nào, em đều phải kéo code mới nhất về và tạo một nhánh (branch) riêng để làm việc.

**Bước 1: Luôn cập nhật code mới nhất từ nhánh `develop` về máy**
Mở Terminal trong VS Code (nhấn phím `` Ctrl + ` ``), đảm bảo em đang ở trong thư mục `Capstone`, và gõ lệnh sau để kéo code mới nhất (tránh đụng code với người khác):
```bash
git checkout develop
git pull origin develop
```

**Bước 2: Tạo nhánh làm việc riêng**
Vì task này mang tính chất chuẩn bị dữ liệu (không phải là một tính năng code logic/feature mới), chúng ta sẽ dùng tiền tố `data/` (thay vì `feature/`). Em đặt tên nhánh là `data/intent-data`.
```bash
git checkout -b data/intent-data
```
*(Lúc này, em đã đứng ở một thế giới riêng an toàn, mọi công việc em làm sẽ không ảnh hưởng đến ai cả).*

---

## Phần 2: Thực hành làm Task (Tạo Dữ Liệu)

### Bước 3: Tạo thư mục `agents` (Đồng bộ kiến trúc SocraticKid)
Hiện tại, trong thư mục `Capstone/backend` của em **chưa có** thư mục `agents`. Em cần tự tay tạo thư mục này. Việc này giúp định hình kiến trúc chuẩn SocraticKid cho các module AI sau này.

**Thực hành:**
1. Nhìn vào cột Explorer bên trái, tìm và click mở rộng thư mục **`backend`**.
2. Click chuột phải vào thư mục `backend`, chọn **New Folder** (Tạo thư mục mới).
3. Đặt tên thư mục mới là: `agents`
4. Nhấn Enter.

### Bước 4: Tạo file `intent_data.csv`
**Thực hành:**
1. Click chuột phải vào thư mục **`agents`** (vừa tạo).
2. Chọn **New File** (Tạo file mới).
3. Đặt tên file chính xác là: `intent_data.csv`

*(Đường dẫn file lúc này là: `Capstone/backend/agents/intent_data.csv`)*

### Bước 5: Thu thập và Nhập dữ liệu (Mẫu chuẩn & Bài tập)
Để mô hình nhận diện chính xác, chúng ta cần khoảng **250 - 300 câu mẫu** trải đều cho 7 nhóm ý định chính.

**Thực hành:**
1. Mở file `intent_data.csv` vừa tạo.
2. **Copy toàn bộ** đoạn text trong khung dưới đây (đây là sườn 20 câu mẫu thầy đã soạn sẵn).
3. **Paste (Dán)** vào file `intent_data.csv`.
4. **Nhiệm vụ của em (hoàn thiện Task):** Dựa vào cấu trúc này, em hãy tự đóng vai học sinh và viết bổ sung thêm các câu bên dưới cho đến khi file đạt khoảng 40-50 câu cho mỗi nhãn. 
   *(Mẹo: Hãy cố tình thêm vào các câu viết tắt, gõ không dấu, hoặc sai lỗi chính tả nhẹ như thật để mô hình AI học thông minh hơn nhé).*

```csv
text,intent
Chào thầy cú,greeting
Hello gia sư,greeting
Hi thầy,greeting
Phân số là gì vậy thầy,ask_concept
Tại sao 2+2=4,ask_concept
Giải thích cho em định lý Pytago,ask_concept
Cho em xin đáp án bài này đi,request_solution
Giải hộ em bài này với,request_solution
Thầy đọc luôn kết quả đi,request_solution
giai luon di thay,request_solution
Em không biết làm bước tiếp theo,need_hint
Khó quá gợi ý cho em đi,need_hint
Thầy hướng dẫn em thêm một chút được không,need_hint
1/2 + 1/3 = 2/5,misconception
3 * 3 = 6,misconception
Diện tích tam giác là cạnh nhân cạnh,misconception
Thầy cú thích ăn chuột không?,chitchat
Hôm nay em mệt quá,chitchat
Thầy có biết hát không,chitchat
Thôi em không học nữa đâu,stop_learning
Tạm biệt thầy,stop_learning
Dừng lại ở đây nhé,stop_learning
```

### Bước 6: Lưu file với chuẩn UTF-8
**Thực hành:** Nhấn tổ hợp phím **`Ctrl + S`** (Windows) hoặc **`Cmd + S`** (Mac) để lưu file. *(VS Code mặc định lưu UTF-8 nên chữ tiếng Việt sẽ được an toàn).*

---

## Phần 3: Lưu lại và Đẩy code lên mạng (Commit & Push)

Sau khi em đã hoàn thiện xong 250 câu và lưu file, hãy lưu công việc lại và đẩy nhánh này lên Github để nhờ team review.

**Bước 7: Code và Commit (Lưu lại công việc)**
Mở lại Terminal, gõ lần lượt 2 lệnh sau (y như mẫu em đã học):
```bash
git add .
git commit -m "chore: tao tap du lieu intent_data.csv de huan luyen ai"
```

**Bước 8: Đẩy nhánh nhỏ này lên Github**
Để đưa nhánh làm việc riêng của em lên mạng cho mọi người xem, gõ lệnh:
```bash
git push -u origin chore/create-intent-data
```

---

## Kiểm tra và Bàn giao
Hãy kiểm tra chéo lại lần cuối cùng thầy:
- [x] Em đã làm đúng quy trình tạo nhánh `chore/create-intent-data` trước khi làm chưa?
- [x] Đã tạo thành công thư mục `agents` trong `backend` chưa?
- [x] Em đã bổ sung thêm câu để tổng số lượng đạt mục tiêu ~250 câu chưa?
- [x] Đã gõ lệnh push đẩy nhánh lên Github thành công chưa?

Nếu tất cả đã được đánh dấu, chúc mừng em! Em đã hoàn thành vòng lặp một task hoàn chỉnh y như một kỹ sư phần mềm thực thụ. Em chỉ việc báo cáo xong task.
