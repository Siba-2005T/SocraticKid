# =============================================================================
# Hugging Face Spaces — Dockerfile cho SocraticKid Backend
# Hugging Face dùng file này để đóng gói và chạy server Python
# =============================================================================

FROM python:3.11-slim

# Tạo user không phải root (bắt buộc cho Hugging Face Spaces)
RUN useradd -m -u 1000 user
USER user

# Đặt thư mục làm việc
WORKDIR /app

# Copy và cài thư viện
COPY --chown=user requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# Copy toàn bộ code
COPY --chown=user . .

# Mở cổng 7860 (cổng mặc định của Hugging Face Spaces)
EXPOSE 7860

# Lệnh khởi động server
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860"]
