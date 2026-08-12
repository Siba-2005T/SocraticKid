# =============================================================================
# SocraticKid Backend — Main Application Entry Point
# Chạy server: uvicorn main:app --reload --port 8000
# =============================================================================

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import settings
from routes.session import router as session_router
from routes.tutor import router as tutor_router

# ─── Khởi tạo FastAPI app ─────────────────────────────────────────────────────
app = FastAPI(
    title="SocraticKid API",
    description="Backend AI Gia sư Socratic dành cho học sinh lớp 4–9 Việt Nam",
    version="1.0.0",
    docs_url="/docs",      # Swagger UI: http://localhost:8000/docs
    redoc_url="/redoc",
)

# ─── CORS: Cho phép Frontend (Vercel) gọi vào API này ────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,  # Danh sách từ .env
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# ─── Đăng ký các Router ───────────────────────────────────────────────────────
app.include_router(session_router)
app.include_router(tutor_router)


# ─── Health Check ─────────────────────────────────────────────────────────────
@app.get("/", tags=["Health"])
def health_check():
    """Kiểm tra server có đang chạy không. Dùng để Hugging Face Spaces giữ server awake."""
    return {
        "status": "ok",
        "app": "SocraticKid Backend",
        "version": "1.0.0",
        "message": "Server đang chạy bình thường! 🚀",
    }


@app.get("/health", tags=["Health"])
def health():
    return {"status": "healthy"}
