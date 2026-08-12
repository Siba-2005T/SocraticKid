---
title: SocraticKid Backend
emoji: 🎓
colorFrom: blue
colorTo: purple
sdk: docker
pinned: false
license: mit
---

# SocraticKid Backend API

Backend AI Gia sư Socratic cho học sinh lớp 4–9 Việt Nam.

## API Endpoints

| Method | Path | Mô tả |
|--------|------|-------|
| GET | `/` | Health check |
| POST | `/api/session` | Tạo phiên học mới |
| PATCH | `/api/session` | Lưu lịch sử chat |
| POST | `/api/tutor` | Gọi AI 5-agent |

## Tài liệu API

Truy cập `/docs` để xem Swagger UI đầy đủ.
