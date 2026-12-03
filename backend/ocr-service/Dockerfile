# Servicio OCR (RapidOCR). Railway lo detecta solo si el servicio tiene
# "Root Directory" = /backend/ocr-service. No se le da dominio público: solo
# lo alcanza el backend por la red privada, y además pide OCR_SERVICE_TOKEN.

# 3.12: onnxruntime no tiene ruedas para las versiones más nuevas de Python.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

# OpenCV (dependencia de RapidOCR) necesita estas librerías del sistema.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY app.py .

RUN useradd --create-home ocr && chown -R ocr:ocr /app
USER ocr

# "::" escucha en IPv6 e IPv4, que es lo que usa la red privada de Railway.
# Railway inyecta PORT; en local, 8001.
CMD ["sh", "-c", "exec uvicorn app:app --host :: --port ${PORT:-8001}"]
