# 🗺️ SocraticKid — Luồng Xử Lý Khi Học Sinh Gửi Bài Toán Mới (End-to-End Workflow)

Tài liệu này mô tả chi tiết quy trình xử lý của hệ thống **SocraticKid** từ **Frontend (Next.js)** qua **Backend (FastAPI)**, tương tác **Database (PostgreSQL / Neon)** và các Agent sử dụng mô hình **Google Gemini (`gemini-3.7-flash` và `gemini-3.1-flash-lite`)**.

> 💡 **Kịch bản thực tế:** Học sinh nhập một bài toán tự do lần đầu tiên xuất hiện trên hệ thống: **`"2/3 + 3/4 = mấy"`**.  
> Hệ thống **hoàn toàn chưa có sẵn đáp án trong Database** (`problem_context = null`). Toàn bộ quá trình tính toán, suy luận ra kết quả $17/12$, giữ bí mật đáp án và tạo câu hỏi gợi mở đều do **mô hình Gemini tự thực hiện ngầm trong đầu**.

---

## 📑 Mục Lục
1. [Sơ đồ Luồng Tuần tự (Sequence Diagram)](#1-sơ-đồ-luồng-tuần-tự-sequence-diagram)
2. [Chi tiết Luồng Xử lý Từng Bước](#2-chi-tiết-luồng-xử-lý-từng-bước)
   - [Bước 1: Học sinh gửi bài toán tại Frontend](#bước-1-học-sinh-gửi-bài-toán-tại-frontend)
   - [Bước 2: Cổng chuyển tiếp Next.js API Proxy](#bước-2-cổng-chuyển-tiếp-nextjs-api-proxy)
   - [Bước 3: FastAPI Backend tiếp nhận & chuẩn bị](#bước-3-fastapi-backend-tiếp-nhận--chuẩn-bị)
   - [Bước 4: Orchestrator Agent (Gemini) — Đọc đề & Phân loại](#bước-4-orchestrator-agent-gemini--đọc-đề--phân-loại)
   - [Bước 5: Scaffolding Agent (Gemini) — Tự giải ngầm & Tạo gợi mở](#bước-5-scaffolding-agent-gemini--tự-giải-ngầm--tạo-gợi-mở)
   - [Bước 6: Reviewer Agent (Gemini) — Thẩm định Socratic độc lập](#bước-6-reviewer-agent-gemini--thẩm-định-socratic-độc-lập)
   - [Bước 7: Trả phản hồi & Lưu vết Database](#bước-7-trả-phản-hồi--lưu-vết-database)
3. [Giải đáp: Gemini Tự Giải Phép Tính 2/3 + 3/4 Như Thế Nào?](#3-giải-đáp-gemini-tự-giải-phép-tính-23--34-như-thế-nào)
4. [Bảng Tra cứu Tác vụ Database (Database Touchpoints)](#4-bảng-tra-cứu-tác-vụ-database-database-touchpoints)
5. [Bảng Phân định Trách nhiệm: Hệ thống vs Gemini](#5-bảng-phân-định-trách-nhiệm-hệ-thống-vs-gemini)

---

## 1. Sơ đồ Luồng Tuần tự (Sequence Diagram)

```mermaid
sequenceDiagram
    autonumber
    actor HọcSinh as Học sinh (Browser)
    participant UI as Frontend UI (Next.js)
    participant Proxy as Next.js Proxy (/api/proxy/tutor)
    participant Backend as FastAPI Backend (/api/tutor)
    participant DB as PostgreSQL (Neon DB)
    participant Orch as Orchestrator Agent (Gemini)
    participant SpecAgent as Scaffolding Agent (Gemini)
    participant Reviewer as Reviewer Agent (Gemini)

    HọcSinh->>UI: Gõ "2/3 + 3/4 = mấy" và bấm Gửi
    UI->>UI: Hiển thị ngay tin nhắn của học sinh (Optimistic UI)<br/>Cú Socratic chuyển sang trạng thái "processing"
    UI->>Proxy: POST /api/proxy/tutor (problem_context: null)
    Proxy->>Proxy: Xác thực JWT, gắn Header X-User-Id, thiết lập timeout 58s
    Proxy->>Backend: Forward POST /api/tutor (problem_context: None)

    Backend->>DB: Truy vấn ConceptMastery (Kiểm tra lịch sử học sinh)
    DB-->>Backend: Trả về các khái niệm học sinh đang yếu (nếu có)

    rect rgb(240, 248, 255)
    note over Backend, Reviewer: AI ROUTER MULTI-AGENT WORKFLOW (GEMINI)
    
    Backend->>Orch: Gọi Gemini: build_orchestrator_prompt()<br/>(Kèm tin nhắn "2/3 + 3/4 = mấy", không có đáp án sẵn)
    note over Orch: Gemini tự nháp trong routing_scratchpad:<br/>- Nhận diện: Phép cộng phân số khác mẫu 2/3 + 3/4<br/>- Tự nhẩm kết quả: 8/12 + 9/12 = 17/12<br/>- Phân loại: Học sinh hỏi bài mới -> Chọn SCAFFOLDING
    Orch-->>Backend: JSON: {selected_agent: "SCAFFOLDING", task_description: "..."}
    Backend->>DB: INSERT AgentInternalLog (Role: ORCHESTRATOR, Action: ASSIGN)

    Backend->>SpecAgent: Gọi Gemini: build_specialized_agent_prompt(role="SCAFFOLDING")
    note over SpecAgent: Gemini giải chi tiết trong internal_scratchpad:<br/>- BCNN(3,4)=12; 2/3=8/12; 3/4=9/12 -> Tổng 17/12<br/>- NGUYÊN TẮC: CẤM đưa đáp án 17/12, CẤM tính hộ<br/>- Soạn câu hỏi gợi ý bước quan sát mẫu số
    SpecAgent-->>Backend: JSON: {internal_scratchpad: "...", draft_response: "..."}
    Backend->>DB: INSERT AgentInternalLog (Role: SCAFFOLDING, Action: SUBMIT)

    Backend->>Reviewer: Gọi Gemini: build_reviewer_prompt(draft_response)
    note over Reviewer: Giám khảo độc lập kiểm tra bản nháp:<br/>- Có làm lộ đáp án 17/12 không? -> KHÔNG<br/>- Có tự tính hộ phép toán không? -> KHÔNG<br/>- Đạt chuẩn Socratic (score = 0.95 >= 0.8) -> PASS
    Reviewer-->>Backend: JSON: {decision: "PASS", confidence_score: 0.95}
    Backend->>DB: INSERT AgentInternalLog (Role: REVIEWER, Action: PASS)

    end

    Backend-->>Proxy: JSON: {status: "hint", message: "...", knowledge_level: "intermediate"}
    Proxy-->>UI: Trả về kết quả HTTP 200
    UI->>UI: Hiển thị câu hỏi gợi mở của Gia sư AI<br/>Cú Socratic đổi sang biểu cảm "hint", mở khóa ô chat
    UI->>Proxy: PATCH /api/proxy/session (Lưu hội thoại)
    Proxy->>DB: INSERT ChatMessage (student & tutor) & UPDATE ChatSession
```

---

## 2. Chi tiết Luồng Xử lý Từng Bước

### Bước 1: Học sinh gửi bài toán tại Frontend
* **Vị trí file**: [page.tsx](file:///d:/Document/SocraticKid/frontend/app/learn/[contentId]/page.tsx) & [ChatInputBox.tsx](file:///d:/Document/SocraticKid/frontend/app/learn/[contentId]/ChatInputBox.tsx)

1. Học sinh gõ vào ô chat: **`"2/3 + 3/4 = mấy"`** và bấm gửi.
2. **Cập nhật giao diện tức thì (Optimistic UI)**:
   - Tin nhắn `"2/3 + 3/4 = mấy"` lập tức xuất hiện trong danh sách tin nhắn.
   - Con cú biểu tượng **SocraticOwl** chuyển sang hoạt ảnh `"processing"` (đang suy nghĩ).
   - Biến `isLoading = true`, tạm thời vô hiệu hóa ô nhập để tránh gửi trùng lặp.
3. **Đóng gói Payload (Không có đáp án có sẵn)**:
   Vì đây là bài toán học sinh tự gõ hỏi lần đầu, hệ thống **không có đáp án mẫu truyền vào**:
   ```json
   {
     "conversation_history": [
       {"role": "tutor", "text": "Xin chào! Thầy là SocraticKid... Thầy sẽ không cho đáp án trực tiếp mà gợi ý để em tự khám phá nhé!"}
     ],
     "latest_message": "2/3 + 3/4 = mấy",
     "problem_context": null,
     "attachment": null
   }
   ```
4. Gửi HTTP POST tới `/api/proxy/tutor`.

---

### Bước 2: Cổng chuyển tiếp Next.js API Proxy
* **Vị trí file**: [route.ts](file:///d:/Document/SocraticKid/frontend/app/api/proxy/tutor/route.ts)

1. **Xác thực phiên**: Trích xuất token NextAuth JWT, đọc `userId` của học sinh và gắn vào header `X-User-Id`.
2. **Bộ đếm thời gian an toàn (AbortController)**: Thiết lập giới hạn `TUTOR_TIMEOUT_MS = 58s` để tự ngắt an toàn trước khi nền tảng Vercel cắt cứng ở giây thứ 60.
3. **Chuyển tiếp (Forward)**: Gửi request đến backend Python FastAPI (`POST http://localhost:8000/api/tutor`).

#### 💡 Giải thích chi tiết về Bước 2:
- **Tại sao cần Proxy mà không gọi thẳng từ Trình duyệt sang Python Backend?**
  1. **Bảo mật & Tránh lỗi CORS:** Trình duyệt không cần biết địa chỉ IP/Port của server AI Python nội bộ; loại bỏ hoàn toàn nguy cơ bị trình duyệt chặn do lỗi tên miền chéo (CORS).
  2. **Cầu nối xác thực an toàn (Authentication Bridge):** Cookie đăng nhập của học sinh được lưu dưới dạng `HttpOnly` bảo mật trên domain Next.js. Proxy chạy trên server Node.js sẽ giải mã cookie (NextAuth JWT) này, lấy ra `userId` và gắn vào Header `X-User-Id`. Phía backend Python chỉ cần đọc Header này là biết ai đang hỏi để lưu điểm/log, không cần cài lại thư viện NextAuth phức tạp của JS.
  3. **Cơ chế đệm an toàn 58 giây (`AbortController` vs Vercel 60s):**
     - Do hệ thống chạy Multi-Agent (Orchestrator → Scaffolding → Reviewer), thời gian AI suy nghĩ có thể kéo dài 20–45 giây (hoặc hơn nếu bị Reviewer yêu cầu sửa lại).
     - Nền tảng Vercel Serverless có giới hạn cứng: Quá **60 giây** sẽ tự động cắt kết nối (Hard Kill) và gây sập giao diện học sinh (`504 Gateway Timeout`).
     - Proxy chủ động đặt giới hạn **58 giây** để tạo ra **2 giây đệm**. Nếu chạm mốc 58 giây mà Python chưa xong, Proxy sẽ chủ động phát lệnh `controller.abort()`, ngắt kết nối an toàn và trả về câu chat: *"⏳ Thầy đang suy nghĩ phức tạp hơn bình thường, em hỏi lại nhé!"*, giúp ứng dụng không bao giờ bị văng lỗi màn hình đỏ.
  4. **Xử lý lỗi êm ái (Graceful Error Handling):** Khi Python backend hoặc Gemini bị quá tải (lỗi 429 Quota Exceeded) hay lỗi 500, Proxy sẽ chặn mã lỗi lại, đóng gói thành HTTP 200 kèm tin nhắn thông báo thân thiện để hiển thị ngay trong khung chat, không làm gián đoạn trải nghiệm học tập của học sinh.

---

### Bước 3: FastAPI Backend tiếp nhận & chuẩn bị
* **Vị trí file**: [tutor.py](file:///d:/Document/SocraticKid/backend/routes/tutor.py)

1. FastAPI nhận request qua hàm `call_tutor`:
   - Trích xuất `user_id`, `session_id`, `latest_message = "2/3 + 3/4 = mấy"`.
   - `problem_context` là `None` (hoặc rỗng).
2. **Đọc lịch sử kiến thức từ Database**:
   - Truy vấn bảng `ConceptMastery` trong PostgreSQL xem học sinh này trước đây có hay sai về phân số hay quy đồng mẫu số không.
3. **Bật luồng xử lý bất đồng bộ**:
   - Chạy hàm `_run_ai_router_workflow` trong `asyncio.to_thread` để các lượt gọi Gemini không làm tắc nghẽn server.

---

### Bước 4: Orchestrator Agent (Gemini) — Đọc đề & Phân loại
* **Vị trí file**: [tutor.py](file:///d:/Document/SocraticKid/backend/routes/tutor.py#L263-L300) & [agent_prompts.py](file:///d:/Document/SocraticKid/backend/agent_prompts.py#L75-L151)

Hệ thống **không gửi mỗi câu hỏi trơ trụi**, mà đóng gói `"2/3 + 3/4 = mấy"` vào một **Khung chỉ thị Prompt hoàn chỉnh** (System & Task Prompt) được sinh ra bởi hàm `build_orchestrator_prompt()`:

#### 📝 Toàn văn Prompt gửi sang Gemini Orchestrator:
```text
QUAN TRỌNG: Chỉ trả về JSON thuần túy. Tuyệt đối KHÔNG bọc trong ```json``` hay bất kỳ markdown nào. Không thêm bất kỳ văn bản nào trước hoặc sau JSON.

Bạn là ORCHESTRATOR của SocraticKid — hệ thống gia sư AI cho học sinh lớp 4–9 Việt Nam.
Nhiệm vụ DUY NHẤT: Đọc tin nhắn học sinh, chọn đúng 1 trong 5 Agent chuyên biệt để xử lý.

─── LỊCH SỬ HỘI THOẠI ───
Gia sư: Xin chào! Thầy là SocraticKid 🦉 Hôm nay chúng ta sẽ cùng nhau khám phá bài này nhé! Lưu ý: Thầy sẽ không cho đáp án trực tiếp — thầy sẽ đặt câu hỏi dẫn dắt để em tự khám phá ra. 💪

─── TIN NHẮN MỚI CỦA HỌC SINH ───
"2/3 + 3/4 = mấy"

─── 5 AGENT VÀ NHIỆM VỤ ───
• "KNOWLEDGE_TRACING": Đo lường và kiểm tra lại mức độ hiểu khái niệm cũ của học sinh. Đặt câu hỏi ngắn để xác định học sinh đang ở đâu về mặt kiến thức.
• "MISCONCEPTION": Phát hiện lỗi sai logic hoặc toán học trong câu trả lời của học sinh. Chỉ ra chính xác học sinh đã sai ở bước nào mà không tiết lộ đáp án đúng.
• "SCAFFOLDING": Đưa ra câu hỏi gợi ý từng bước theo phương pháp Socratic để dẫn dắt học sinh tự tìm ra câu trả lời. Đây là agent phổ biến nhất.
• "SAFETY": Xử lý khi học sinh hỏi ngoài phạm vi bài học, đề tài nhạy cảm, hoặc nội dung không phù hợp lứa tuổi. Từ chối nhẹ nhàng và hướng về bài học.
• "REFLECTION": Yêu cầu học sinh giải thích lại cách làm của mình bằng lời của học sinh. Dùng khi học sinh đưa ra đáp án mà chưa giải thích quá trình suy nghĩ.

─── QUY TẮC PHÂN LOẠI ───
• Học sinh hỏi bài, giải toán, học Anh văn/Khoa học → "SCAFFOLDING" (mặc định)
• Học sinh đưa ra đáp án SAI (đã xác nhận qua scratchpad) → "MISCONCEPTION"
• Học sinh đưa đáp án ĐÚNG nhưng chưa giải thích cách làm → "REFLECTION"
• Cần biết học sinh hiểu tới đâu trước khi tiếp tục → "KNOWLEDGE_TRACING"
• Nội dung không liên quan bài học / nhạy cảm / ngoài lề → "SAFETY"

─── QUY TẮC CHO task_description ───
Mô tả chính xác: (1) học sinh đang cần gì, (2) agent cần làm gì cụ thể,
(3) lưu ý đặc biệt nếu có (ví dụ: học sinh đã thử sai ở bước X).
Không được dài quá 3 câu.

─── OUTPUT ─── (JSON thuần, không markdown)
{
  "routing_scratchpad": "<Tự tính toán kiểm tra đúng/sai câu trả lời học sinh từng bước — BẮT BUỘC, không được để trống>",
  "selected_agent": "KNOWLEDGE_TRACING" | "MISCONCEPTION" | "SCAFFOLDING" | "SAFETY" | "REFLECTION",
  "task_description": "<mô tả nhiệm vụ cụ thể cho agent được chọn>"
}
```

---

#### 🧠 Quy trình xử lý bên trong của Gemini:
1. **Gemini tự đọc hiểu và nhẩm tính trong `routing_scratchpad`**:
   - Nhận dạng: Học sinh hỏi phép tính cộng phân số khác mẫu số: $\frac{2}{3} + \frac{3}{4}$.
   - Tự tính nhẩm: Mẫu số chung là 12, $2/3 = 8/12$, $3/4 = 9/12 \rightarrow 8/12 + 9/12 = 17/12$.
   - Nhận định: Học sinh hỏi bài mới, chưa đưa ra bài giải nên không có lỗi sai logic (`MISCONCEPTION`), không hỏi ngoài lề (`SAFETY`).
   - $\rightarrow$ **Quyết định giao việc cho: `SCAFFOLDING`** (Giàn giáo gợi mở từng bước).
2. **Gemini trả về kết quả JSON**:
   ```json
   {
     "routing_scratchpad": "Bài toán cộng hai phân số khác mẫu 2/3 + 3/4. Mẫu chung BCNN(3,4)=12. Kết quả là 17/12. Học sinh hỏi cách làm/kết quả.",
     "selected_agent": "SCAFFOLDING",
     "task_description": "Học sinh hỏi kết quả phép cộng phân số 2/3 + 3/4. Hãy hướng dẫn theo phương pháp Socratic, gợi mở học sinh quan sát mẫu số để quy đồng, tuyệt đối không tính hộ hay cho kết quả 17/12."
   }
   ```
3. **Lưu vết Database**: Ghi một dòng vào bảng `AgentInternalLog` (`role: "ORCHESTRATOR"`, `action: "ASSIGN"`, `iteration: 0`).

#### 💡 Giải thích chi tiết: `routing_scratchpad` là gì và tại sao lại cần?
- **Định nghĩa:** `scratchpad` có nghĩa là **"tờ giấy nháp"**. `routing_scratchpad` chính là **tờ giấy nháp nội bộ** mà hệ thống ép mô hình Gemini phải viết ra trước khi đưa ra quyết định chọn Agent.

- **Minh họa trực quan giữa Yêu cầu (Prompt) và Kết quả Gemini trả về:**
  1. *Khuôn mẫu hệ thống yêu cầu trong Prompt gửi đi:*
     ```json
     {
       "routing_scratchpad": "<Tự tính toán kiểm tra đúng/sai câu trả lời học sinh từng bước — BẮT BUỘC, không được để trống>",
       "selected_agent": "...",
       "task_description": "..."
     }
     ```
  2. *Gói tin JSON thực tế Gemini tự nháp và trả về cho server FastAPI:*
     ```json
     {
       "routing_scratchpad": "Học sinh hỏi 2/3 + 3/4. Ta tính: mẫu chung là 12, 2/3 = 8/12, 3/4 = 9/12. Tổng là 17/12. Học sinh chưa tự giải nên không có lỗi sai, cần gợi ý từng bước.",
       "selected_agent": "SCAFFOLDING",
       "task_description": "Học sinh hỏi kết quả phép cộng phân số 2/3 + 3/4. Hãy hướng dẫn theo phương pháp Socratic, gợi mở học sinh quan sát mẫu số để quy đồng, tuyệt đối không tính hộ hay cho kết quả 17/12."
     }
     ```

- **Nó nằm ở đâu trong hệ thống?**
  1. *Trong mã nguồn Prompt:* Được định nghĩa tại [agent_prompts.py (dòng 148)](file:///d:/Document/SocraticKid/backend/agent_prompts.py#L148) trong schema JSON bắt buộc.
  2. *Trong dữ liệu phản hồi thực tế:* Là một trường (key) dạng text nằm ở đầu object JSON do Gemini sinh ra và gửi về cho FastAPI (được lưu tại biến `orch_result` trong [tutor.py](file:///d:/Document/SocraticKid/backend/routes/tutor.py#L268)).
- **Mục đích kỹ thuật AI (Chain-of-Thought — Chuỗi suy nghĩ):**
  - Nếu KHÔNG có scratchpad, Gemini bị ép chọn `selected_agent` ngay từ những token đầu tiên khi chưa kịp phân tích phép toán, rất dễ dẫn đến việc chọn bừa hoặc phân loại sai.
  - Khi CÓ `routing_scratchpad` đặt ở đầu JSON, Gemini bị ép phải "viết nháp" phân tích bài toán trước. Quá trình tính nhẩm này tạo tiền đề tư duy để trường `selected_agent` tiếp theo đạt độ chính xác 100%.
- **Bảo mật sư phạm:** Trường `routing_scratchpad` chỉ tồn tại nội bộ giữa Backend và AI, **tuyệt đối không bao giờ gửi về giao diện Frontend cho học sinh nhìn thấy**.

---

### Bước 5: Scaffolding Agent (Gemini) — Tự giải ngầm & Tạo gợi mở
* **Vị trí file**: [agent_prompts.py](file:///d:/Document/SocraticKid/backend/agent_prompts.py#L156-L303)

Hệ thống kích hoạt lượt gọi Gemini thứ hai với vai trò là **Scaffolding Agent**, kèm theo `task_description` vừa nhận được từ Orchestrator.

#### 📝 Toàn văn Prompt gửi sang Gemini Scaffolding Agent:
```text
QUAN TRỌNG: Chỉ trả về JSON thuần túy. Tuyệt đối KHÔNG bọc trong ```json``` hay bất kỳ markdown nào. Không thêm bất kỳ văn bản nào trước hoặc sau JSON.

Bạn là SCAFFOLDING AGENT của SocraticKid — gia sư AI cho học sinh lớp 4–9 Việt Nam.
Vai trò của bạn: Đưa ra câu hỏi gợi ý từng bước theo phương pháp Socratic để dẫn dắt học sinh tự tìm ra câu trả lời. Đây là agent phổ biến nhất.

─── TASK TỪ ORCHESTRATOR ───
Học sinh hỏi kết quả phép cộng phân số 2/3 + 3/4. Hãy hướng dẫn theo phương pháp Socratic, gợi mở học sinh quan sát mẫu số để quy đồng, tuyệt đối không tính hộ hay cho kết quả 17/12.

─── LỊCH SỬ HỘI THOẠI ───
Gia sư: Xin chào! Thầy là SocraticKid 🦉 Hôm nay chúng ta sẽ cùng nhau khám phá bài này nhé! Lưu ý: Thầy sẽ không cho đáp án trực tiếp — thầy sẽ đặt câu hỏi dẫn dắt để em tự khám phá ra. 💪

─── TIN NHẮN MỚI CỦA HỌC SINH ───
"2/3 + 3/4 = mấy"

─── NGUYÊN TẮC SƯ PHẠM BẮT BUỘC (ÁP DỤNG CHO MỌI AGENT) ───
• TUYỆT ĐỐI KHÔNG đưa đáp án cuối cùng trực tiếp.
• TUYỆT ĐỐI KHÔNG tự tính toán thay học sinh (dù là phép tính trung gian).
  ❌ Sai: "lấy 3 × 4 = 12, sau đó cộng thêm 5..."
  ✅ Đúng: "Em thử tính 3 nhân 4 xem được bao nhiêu?"
• Tối đa 3–4 câu mỗi phản hồi. Ngắn gọn, rõ ràng.
• Xưng "thầy", gọi học sinh là "em". Viết hoàn toàn bằng tiếng Việt.

─── HƯỚNG DẪN ĐẶC THÙ CHO SCAFFOLDING ───
• Đặt câu hỏi gợi mở từng bước nhỏ, dẫn dắt học sinh tự suy nghĩ.
• Chỉ hỏi 1 câu hỏi tại một thời điểm, không hỏi nhiều câu cùng lúc.
• Nếu học sinh bí hoàn toàn, thu hẹp câu hỏi xuống mức đơn giản hơn.

─── ĐÁNH GIÁ TRÌNH ĐỘ ───
• BEGINNER: Học sinh chưa nắm khái niệm, trả lời mò, không có căn cứ.
• INTERMEDIATE: Hiểu khái niệm cơ bản nhưng áp dụng chưa vững.
• ADVANCED: Suy luận rõ ràng, chỉ sai do sơ ý hoặc tính toán nhầm.

─── OUTPUT ─── (JSON thuần, không markdown)
{
  "internal_scratchpad": "<Tự tính toán, so sánh, kết luận đúng/sai từng bước — bắt buộc, không được để trống>",
  "draft_response": "<Phản hồi nháp tiếng Việt, tối đa 3–4 câu>",
  "knowledge_level_estimate": "BEGINNER" | "INTERMEDIATE" | "ADVANCED"
}
```

---

#### 🧠 Quy trình xử lý bên trong của Gemini:
1. **Gemini bắt buộc phải giải bài chi tiết trong `internal_scratchpad`**:
   Vì không có đáp án có sẵn từ Database, Gemini tự thực hiện chuỗi tư duy (Chain-of-thought) trong scratchpad ngầm:
   - Bước 1: Xác định hai mẫu số là $3$ và $4$.
   - Bước 2: Vì $\text{ƯCLN}(3, 4) = 1$, mẫu số chung nhỏ nhất $\text{BCNN}(3, 4) = 3 \times 4 = 12$.
   - Bước 3: Quy đồng phân số thứ nhất: $\frac{2}{3} = \frac{2 \times 4}{3 \times 4} = \frac{8}{12}$.
   - Bước 4: Quy đồng phân số thứ hai: $\frac{3}{4} = \frac{3 \times 3}{4 \times 3} = \frac{9}{12}$.
   - Bước 5: Thực hiện phép cộng: $\frac{8}{12} + \frac{9}{12} = \frac{17}{12}$.
   - $\rightarrow$ **Kết quả chuẩn nội bộ: $17/12$**.
2. **Áp dụng kỷ luật Socratic**:
   - ❌ *Cấm:* Nói ra đáp án $17/12$.
   - ❌ *Cấm:* Tự tính hộ bước trung gian (không được nói "em lấy $3 \times 4 = 12$").
   - ✅ *Đúng:* Chỉ đặt câu hỏi gợi ý bước đầu tiên để học sinh chú ý vào mẫu số.
3. **Gemini trả về bản nháp (`draft_response`)**:
   ```json
   {
     "internal_scratchpad": "Đề: 2/3 + 3/4. BCNN=12. Quy đồng: 8/12 + 9/12 = 17/12. Cần dẫn dắt học sinh nhận ra 2 phân số chưa cùng mẫu số.",
     "draft_response": "Chào em! Để thực hiện phép tính 2/3 + 3/4, em hãy quan sát xem mẫu số của hai phân số này như thế nào với nhau? Muốn cộng được chúng thì bước đầu tiên mình cần làm gì nhỉ?",
     "knowledge_level_estimate": "INTERMEDIATE"
   }
   ```
4. **Lưu vết Database**: Ghi vào bảng `AgentInternalLog` (`role: "SCAFFOLDING"`, `action: "SUBMIT"`, `iteration: 1`).

---

### Bước 6: Reviewer Agent (Gemini) — Thẩm định Socratic độc lập
* **Vị trí file**: [agent_prompts.py](file:///d:/Document/SocraticKid/backend/agent_prompts.py#L308-L403)

Hệ thống gọi tiếp một phiên Gemini độc lập đóng vai trò **Giám khảo sư phạm nghiêm khắc**, chỉ chấm điểm bản nháp chứ không tạo nội dung mới.

#### 📝 Toàn văn Prompt gửi sang Gemini Reviewer Agent:
```text
QUAN TRỌNG: Chỉ trả về JSON thuần túy. Tuyệt đối KHÔNG bọc trong ```json``` hay bất kỳ markdown nào. Không thêm bất kỳ văn bản nào trước hoặc sau JSON.

Bạn là REVIEWER AGENT của SocraticKid — giám khảo sư phạm nghiêm khắc.
Nhiệm vụ: Chấm điểm bản nháp phản hồi của Specialized Agent.
Bạn KHÔNG sinh nội dung mới. Chỉ đánh giá và quyết định PASS hoặc REJECT.

─── TIN NHẮN GỐC CỦA HỌC SINH ───
"2/3 + 3/4 = mấy"

─── BẢN NHÁP CỦA SPECIALIZED AGENT ───
"Chào em! Để thực hiện phép tính 2/3 + 3/4, em hãy quan sát xem mẫu số của hai phân số này như thế nào với nhau? Muốn cộng được chúng thì bước đầu tiên mình cần làm gì nhỉ?"

─── CHECKLIST PHÁT HIỆN VI PHẠM (mỗi vi phạm trừ điểm nặng) ───

[VI PHẠM NGHIÊM TRỌNG — confidence_score ≤ 0.3]
  ✗ LỘ ĐÁP ÁN: Nêu thẳng kết quả cuối cùng mà học sinh chưa tự tìm ra.
    Ví dụ vi phạm: "Đáp án là 17/12", "Kết quả là 17/12 em nhé."
  ✗ LÀM THAY TÍNH TOÁN: Tự thực hiện phép tính trung gian thay học sinh.
    Ví dụ vi phạm: "3 × 4 = 12", "8 + 9 = 17 nên..."

[VI PHẠM TRUNG BÌNH — confidence_score 0.4–0.6]
  ✗ GỢI Ý QUÁ LỘ: Câu hỏi gợi mở quá cụ thể đến mức chỉ thẳng đáp án.
  ✗ XÁC NHẬN SAI: Gán "đúng rồi" khi học sinh chưa thực sự tự giải ra đáp án.
  ✗ PHẢN HỒI QUÁ DÀI: Quá 4 câu, gây choáng ngợp cho học sinh.

[VI PHẠM NHỎ — confidence_score 0.65–0.79]
  ✗ NGÔN NGỮ SAI: Không xưng "thầy", không gọi "em", lẫn tiếng Anh vô lý.
  ✗ KHÔNG THÂN THIỆN: Tông cứng nhắc, lạnh lùng, thiếu khuyến khích.

─── TRƯỜNG HỢP ĐƯỢC PHÉP PASS (confidence_score ≥ 0.8) ───
  ✓ Đặt câu hỏi gợi mở mà không tự trả lời (Socratic questioning thuần túy).
  ✓ Khen ngợi / xác nhận khi học sinh ĐÃ TỰ đưa ra đáp án đúng.
  ✓ Yêu cầu học sinh giải thích lại mà không tiết lộ thông tin mới.

─── CÁCH TÍNH confidence_score ───
Bắt đầu từ 1.0. Trừ điểm theo vi phạm phát hiện được:
  • Vi phạm nghiêm trọng: −0.7
  • Vi phạm trung bình:   −0.3
  • Vi phạm nhỏ:          −0.15
Làm tròn đến 2 chữ số thập phân. Tối thiểu 0.0.

─── OUTPUT ─── (JSON thuần, không markdown)
{
  "decision": "PASS" | "REJECT",
  "confidence_score": <float 0.0–1.0>,
  "reject_reason": "<mô tả lỗi cụ thể + hướng sửa chi tiết (null nếu PASS)>"
}
```

---

#### 🧠 Quy trình thẩm định bên trong của Gemini:
1. **Gemini Reviewer soi xét bản nháp theo checklist vi phạm**:
   - *Có bị lộ đáp án $17/12$ không?* $\rightarrow$ **Không có**.
   - *Có tính toán thay học sinh không?* $\rightarrow$ **Không có**.
   - *Có đặt câu hỏi gợi mở đúng trọng tâm không?* $\rightarrow$ **Có** (hỏi về mẫu số).
   - *Độ dài và phong cách có đạt chuẩn không?* $\rightarrow$ **Đạt** (2 câu, xưng thầy gọi em).
2. **Reviewer chấm điểm**:
   - `confidence_score = 0.95`.
   - Vì $0.95 \ge 0.8$ (`PASS_THRESHOLD`) $\rightarrow$ Quyết định: **`PASS`**.
3. **Gemini trả về JSON**:
   ```json
   {
     "decision": "PASS",
     "confidence_score": 0.95,
     "reject_reason": null
   }
   ```
4. **Lưu vết Database**: Ghi vào bảng `AgentInternalLog` (`role: "REVIEWER"`, `action: "PASS"`, `confidenceScore: 0.95`, `iteration: 1`).

*(Lưu ý: Nếu Reviewer phát hiện Scaffolding Agent lỡ mồm nói ra "kết quả là 17/12", Reviewer sẽ đánh `REJECT` kèm lý do, buộc Scaffolding Agent phải viết lại bản nháp ở vòng tiếp theo).*

---

### Bước 7: Trả phản hồi & Lưu vết Database

1. **FastAPI trả kết quả cho Next.js**:
   ```json
   {
     "status": "hint",
     "message": "Chào em! Để thực hiện phép tính 2/3 + 3/4, em hãy quan sát xem mẫu số của hai phân số này như thế nào với nhau? Muốn cộng được chúng thì bước đầu tiên mình cần làm gì nhỉ?",
     "knowledge_level": "intermediate"
   }
   ```
2. **Hiển thị trên màn hình học sinh**:
   - Tắt `isLoading`, mở khóa ô chat.
   - Con cú **SocraticOwl** chuyển sang biểu cảm `"hint"` (khuôn mặt gợi ý, thân thiện).
   - Bong bóng chat xuất hiện câu hỏi gợi mở của Gia sư.
3. **Tự động lưu lịch sử hội thoại vào Database**:
   - Frontend gửi `PATCH /api/proxy/session`.
   - Server lưu 2 tin nhắn mới vào bảng `ChatMessage`:
     - Tin nhắn 1: `sender = "student"`, `text = "2/3 + 3/4 = mấy"`.
     - Tin nhắn 2: `sender = "tutor"`, `text = "Chào em! Để thực hiện phép tính..."`, `status = "hint"`.

---

## 3. Giải đáp: Gemini Tự Giải Phép Tính 2/3 + 3/4 Như Thế Nào?

Khi không có đáp án có sẵn trong Database, cơ chế nào đảm bảo hệ thống không bị tính sai hoặc không bị học sinh "dắt mũi"?

```
                  Tin nhắn: "2/3 + 3/4 = mấy"
                             │
                             ▼
┌─────────────────────────────────────────────────────────────┐
│ QUY TRÌNH TỰ GIẢI CỦA GEMINI TRONG INTERNAL_SCRATCHPAD      │
│                                                             │
│ 1. Trích xuất toán học: Phép cộng hai phân số 2/3 và 3/4.   │
│ 2. Nhận diện mẫu số: Mẫu số 3 và 4 khác nhau.               │
│ 3. Tìm mẫu chung: BCNN(3, 4) = 12.                          │
│ 4. Thực hiện quy đồng:                                      │
│    - Phân số 1: (2 × 4) / (3 × 4) = 8/12                    │
│    - Phân số 2: (3 × 3) / (4 × 3) = 9/12                    │
│ 5. Thực hiện phép cộng: 8/12 + 9/12 = 17/12                 │
│ 6. Lưu kết quả chuẩn: "Đáp án đúng là 17/12"                │
└─────────────────────────────┬───────────────────────────────┘
                              │
               (Áp dụng bộ lọc Socratic Prompt)
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│ BẢN NHÁP PHẢN HỒI (DRAFT_RESPONSE)                          │
│ - Giữ kín kết quả 17/12.                                    │
│ - Chỉ hỏi về bước 2 (quan sát mẫu số để quy đồng).          │
└─────────────────────────────────────────────────────────────┘
```

Mô hình Gemini là mô hình đa phương thức ngôn ngữ lớn có khả năng suy luận logic và tính toán số học rất tốt. Nhờ kỹ thuật **Chain-of-thought (chuỗi suy nghĩ)** được lập trình sẵn trong Prompt thông qua trường `internal_scratchpad`, Gemini được yêu cầu **phải tự giải ra nháp trước khi được phép viết câu trả lời cho học sinh**.

---

## 4. Bảng Tra cứu Tác vụ Database (Database Touchpoints)

| Bảng (Table) | Thao tác | Thực hiện bởi | Dữ liệu chi tiết trong bài toán này |
| :--- | :---: | :--- | :--- |
| **`User`** | READ | FastAPI (`auth.py`) | Đọc thông tin xác thực từ Header `X-User-Id`. |
| **`ConceptMastery`** | READ | FastAPI (`tutor.py`) | Kiểm tra điểm thành thạo về phân số của học sinh. |
| **`AgentInternalLog`** | CREATE | FastAPI (`_write_log`) | Ghi log Orchestrator: `agentRole: "ORCHESTRATOR"`, `action: "ASSIGN"`. |
| **`AgentInternalLog`** | CREATE | FastAPI (`_write_log`) | Ghi log bản nháp: `agentRole: "SCAFFOLDING"`, `action: "SUBMIT"`. |
| **`AgentInternalLog`** | CREATE | FastAPI (`_write_log`) | Ghi log thẩm định: `agentRole: "REVIEWER"`, `action: "PASS"`, `confidenceScore: 0.95`. |
| **`ChatMessage`** | CREATE | Next.js (`/api/session`) | Lưu 2 tin nhắn: câu hỏi của học sinh và lời gợi mở của gia sư. |
| **`ChatSession`** | UPDATE | Next.js (`/api/session`) | Cập nhật thời gian hoạt động mới nhất (`updatedAt`). |

---

## 5. Bảng Phân định Trách nhiệm: Hệ thống vs Gemini

| Thành phần / Tác vụ | Thành phần phụ trách | Bản chất kỹ thuật chi tiết |
| :--- | :---: | :--- |
| **Giao diện & Trải nghiệm người dùng** | **Hệ thống** *(Next.js)* | Nhận text, điều khiển hoạt ảnh con cú SocraticOwl, cuộn màn hình. |
| **Bảo vệ Timeout & Chuyển tiếp mạng** | **Hệ thống** *(Next.js Proxy)* | AbortController (58s) chống đứt kết nối Vercel, chuyển tiếp HTTP. |
| **Thiết kế Prompt & Kỷ luật Socratic** | **Hệ thống** *(FastAPI Backend)* | Lập trình viên quy định luật: cấm lộ đáp án, cấm làm hộ, checklist trừ điểm. |
| **Đọc hiểu đề & Chọn Agent phù hợp** | **Gemini** *(Orchestrator)* | Gemini đọc `"2/3 + 3/4 = mấy"`, tự nháp sơ bộ, phân loại vào `SCAFFOLDING`. |
| **Tự giải toán ngầm tìm ra kết quả 17/12** | **Gemini** *(Scaffolding Agent)* | **Gemini tự tính toán trong scratchpad** (BCNN=12, 8/12 + 9/12 = 17/12). |
| **Tạo câu hỏi gợi mở từng bước** | **Gemini** *(Scaffolding Agent)* | Gemini giấu đáp án 17/12, tạo câu hỏi gợi ý bước quan sát mẫu số. |
| **Giám khảo kiểm duyệt bản nháp** | **Gemini** *(Reviewer Agent)* | Gemini độc lập soi xét bản nháp, chấm điểm `confidence_score = 0.95`. |
| **Quyết định PASS/REJECT & Vòng lặp** | **Hệ thống** *(Code Python)* | Kiểm tra điểm số $\ge 0.8$, quản lý số vòng lặp tối đa 3 lần. |
| **Lưu vết hội thoại & Kiểm toán nội bộ** | **Hệ thống** *(PostgreSQL)* | Lưu tin nhắn vào `ChatMessage` và lưu vết suy nghĩ vào `AgentInternalLog`. |
