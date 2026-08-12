# =============================================================================
# SocraticKid Backend — Dockerfile (Koyeb / Render / Docker chung)
# =============================================================================

FROM python:3.11-slim

# Đặt thư mục làm việc
WORKDIR /app

# Copy và cài thư viện
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# Copy toàn bộ code
COPY . .

# Mở cổng 8000
EXPOSE 8000

# Lệnh khởi động server
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
