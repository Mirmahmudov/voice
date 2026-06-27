"""Telegram'ga audio va xabar yuborish (yangi yozuv kelganda)."""
import logging

import httpx

from app.config import settings

logger = logging.getLogger("notifications")

TG_API = "https://api.telegram.org"


async def send_recording_to_telegram(
    chat_id: str,
    file_bytes: bytes,
    filename: str,
    fmt: str,
    caption: str,
) -> None:
    """
    Yozuvni Telegram chatiga yuboradi.
    Opus (ogg) → sendVoice (chatда bevosita eshitiladi), aks holda → sendAudio.
    Xatolik upload'ni buzmaydi (fire-and-forget).
    """
    token = settings.TELEGRAM_BOT_TOKEN
    if not token or not chat_id:
        return

    is_voice = fmt.lower() in ("opus", "ogg")
    method = "sendVoice" if is_voice else "sendAudio"
    field = "voice" if is_voice else "audio"

    url = f"{TG_API}/bot{token}/{method}"
    data = {"chat_id": chat_id, "caption": caption}
    files = {field: (filename, file_bytes, "audio/ogg")}

    try:
        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(url, data=data, files=files)
            if resp.status_code != 200:
                logger.warning("Telegram %s xato: %s %s", method, resp.status_code, resp.text[:200])
    except Exception as exc:  # noqa: BLE001
        logger.warning("Telegram yuborilmadi: %s", exc)
