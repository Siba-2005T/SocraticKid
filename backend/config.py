# =============================================================================
# SocraticKid Backend — Cấu hình (Settings)
# Đọc biến môi trường từ file .env
# =============================================================================

from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    DATABASE_URL: str
    GEMINI_API_KEY: str
    GEMINI_MODEL_TUTOR: str = "gemini-3.5-flash-lite"   # Chỉ Tutor Agent gọi Gemini; Orchestrator & Reviewer dùng Python thuần
    NEXTAUTH_SECRET: str
    ALLOWED_ORIGINS: str = "http://localhost:3000"

    @property
    def allowed_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",")]

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
