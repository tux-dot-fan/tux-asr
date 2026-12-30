# Docker Hub 在当前网络下被 DNS 污染，使用国内镜像源拉取基础镜像；
# 网络正常时也可改回 python:3.12-slim
FROM docker.1ms.run/library/python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
    && rm -rf /var/lib/apt/lists/*

RUN pip install --no-cache-dir \
        sherpa-onnx==2.0.4 \
        numpy \
        fastapi \
        "uvicorn[standard]" \
        python-multipart

WORKDIR /app
COPY app.py /app/app.py

EXPOSE 8100
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8100", "--workers", "1"]
