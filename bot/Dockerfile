FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PIP_NO_CACHE_DIR=1
WORKDIR /app

# Backend modullarini bot ulashadi
COPY bot/requirements.txt /app/bot/requirements.txt
RUN pip install -r /app/bot/requirements.txt

COPY backend /app/backend
COPY bot /app/bot

CMD ["python", "bot/bot.py"]
