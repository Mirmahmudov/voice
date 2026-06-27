from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, File, Form, UploadFile, status
from fastapi.concurrency import run_in_threadpool

from app.core import storage
from app.deps import CurrentDevice, DbDep
from app.models.company import Company
from app.models.enums import DeviceStatus
from app.models.recording import Recording
from app.notifications import send_recording_to_telegram
from app.schemas.device import DeviceConfigOut

router = APIRouter(prefix="/agent", tags=["agent"])


async def _touch(device, db: DbDep) -> None:
    device.status = DeviceStatus.online
    device.last_seen = datetime.now(timezone.utc)
    await db.flush()


@router.get("/config", response_model=DeviceConfigOut)
async def get_config(device: CurrentDevice, db: DbDep):
    """Agent yozish jadvali va sozlamalarini shu yerdan oladi (remote config)."""
    company = await db.get(Company, device.company_id)
    segment = device.config.get("segment_seconds") or company.segment_seconds
    await _touch(device, db)
    return DeviceConfigOut(
        device_id=device.id,
        name=device.name,
        is_enabled=device.is_enabled,
        segment_seconds=segment,
        schedule=device.schedule,
        config=device.config,
    )


@router.post("/heartbeat", status_code=status.HTTP_204_NO_CONTENT)
async def heartbeat(device: CurrentDevice, db: DbDep):
    """Agent tirikligini bildiradi (har bir necha daqiqada)."""
    await _touch(device, db)


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_recording(
    device: CurrentDevice,
    db: DbDep,
    background: BackgroundTasks,
    file: UploadFile = File(...),
    started_at: datetime = Form(...),
    ended_at: datetime | None = Form(None),
    duration_sec: float = Form(0.0),
    fmt: str = Form("opus"),
):
    """
    Agent bitta audio segmentni yuklaydi.
    Fayl MinIO'ga, metadata PostgreSQL'ga yoziladi.
    Muvaffaqiyatda agent lokal nusxani o'chiradi.
    """
    data = await file.read()

    ts = started_at.strftime("%Y%m%d_%H%M%S")
    key = f"company_{device.company_id}/device_{device.id}/{ts}.{fmt}"

    await run_in_threadpool(storage.put_object, key, data, "audio/ogg")

    rec = Recording(
        company_id=device.company_id,
        device_id=device.id,
        storage_key=key,
        format=fmt,
        size_bytes=len(data),
        duration_sec=duration_sec,
        started_at=started_at,
        ended_at=ended_at,
    )
    db.add(rec)
    await _touch(device, db)
    await db.flush()

    # Yangi yozuv — biznes Telegram chatiga audio + ma'lumot yuboramiz (fonда)
    company = await db.get(Company, device.company_id)
    if company and company.telegram_chat_id:
        local_t = started_at.strftime("%Y-%m-%d %H:%M")
        mins = int(duration_sec // 60)
        secs = int(duration_sec % 60)
        caption = f"🎙 {device.name}\n🕐 {local_t}\n⏱ {mins}:{secs:02d}"
        background.add_task(
            send_recording_to_telegram,
            company.telegram_chat_id,
            data,
            f"{ts}.{fmt}",
            fmt,
            caption,
        )

    return {"id": rec.id, "storage_key": key, "size_bytes": len(data)}
