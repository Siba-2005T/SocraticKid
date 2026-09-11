# SocraticKid 🦉

> **Hệ thống AI Gia sư Socratic tương tác thông minh dành cho học sinh lớp 4–9 tại Việt Nam.**

SocraticKid áp dụng phương pháp Socratic: không giải hộ bài toán, không đọc đáp án trực tiếp mà gợi mở tư duy, dẫn dắt học sinh từng bước tự tìm ra lời giải.

---

## 📂 Cấu Trúc Dự Án (Project Structure)

```text
SocraticKid/
├── backend/                           # FastAPI Service (Python)
│   ├── agents/                        # Module quản lý toàn bộ AI Agents
│   │   ├── __init__.py                # Package exports
│   │   ├── agent_prompts.py           # Prompts cho các Specialized Agents
│   │   ├── reviewer.py                # Rule-based Reviewer Agent (Python thuần)
│   │   └── orchestrator.py            # Orchestrator Agent (Placeholder mở rộng)
│   ├── routes/                        # Các API Endpoints
│   │   ├── session.py                 # Quản lý phiên hội thoại & phản hồi
│   │   └── tutor.py                   # Multi-agent workflow API router
│   ├── auth.py                        # Xác thực người dùng
│   ├── config.py                      # Cấu hình Pydantic & môi trường
│   ├── database.py                    # Mô hình SQLAlchemy & kết nối PostgreSQL
│   ├── main.py                        # Entrypoint FastAPI server
│   └── requirements.txt               # Thư viện Python phụ thuộc
│
├── frontend/                          # Next.js App Router (TypeScript, React 19, Tailwind)
│   ├── app/                           # App Router pages (learn, admin, login, onboarding...)
│   │   └── components/                # UI Components dùng chung (ChatBubble, SocraticOwl...)
│   ├── assets/                        # Static assets & Lottie animations
│   ├── lib/                           # Utility functions & client Prisma/Auth
│   ├── prisma/                        # Schema Prisma, Seed & Reset Database
│   │   ├── schema.prisma              # Định nghĩa schema DB
│   │   ├── seed.ts                    # Khởi tạo dữ liệu mẫu
│   │   └── reset-db.ts                # Dọn dẹp dữ liệu trò chuyện & onboarding
│   └── package.json                   # Scripts & dependencies
│
├── docs/                              # Tài liệu kỹ thuật, kiến trúc & sprint
│   ├── workflow.md                    # Kiến trúc chi tiết Multi-Agent Workflow
│   ├── technical_summary.md           # Báo cáo tóm tắt kiến trúc kỹ thuật
│   ├── content_sprint.md              # Kế hoạch Sprint & giáo trình nội dung
│   ├── step_by_step_US1.2.md          # Hướng dẫn chi tiết triển khai User Story 1.2
│   └── all_code.md                    # File tổng hợp toàn bộ mã nguồn dự án
│
└── scripts/                           # Các script công cụ / tự động hóa
    └── generate_all_code.py           # Quét và gom toàn bộ mã nguồn vào docs/all_code.md
```

---

## 🚀 Hướng Dẫn Khởi Chạy (Getting Started)

### 1. Khởi động Backend (FastAPI)
```bash
cd backend
# Tạo và kích hoạt môi trường ảo (nếu chưa có)
python -m venv venv
venv\Scripts\activate

# Cài đặt thư viện
pip install -r requirements.txt

# Khởi chạy server
uvicorn main:app --reload --port 8000
```
- API Docs (Swagger UI): [http://localhost:8000/docs](http://localhost:8000/docs)

### 2. Khởi động Frontend (Next.js)
```bash
cd frontend
# Cài đặt dependencies
npm install

# Đồng bộ Prisma & khởi chạy dev server
npm run db:push
npm run dev
```
- Frontend Web: [http://localhost:3000](http://localhost:3000)

### 3. Các Lệnh Tiện Ích
- **Dọn dẹp / Reset Database**:
  ```bash
  cd frontend
  npm run db:reset
  ```
- **Sinh file tổng hợp mã nguồn**:
  ```bash
  python scripts/generate_all_code.py
  ```
