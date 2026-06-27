"""Fon vazifalari: offline belgilash va eski yozuvlarni tozalash (retention)."""
import asyncio
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import select, update

from app.core import storage
from app.database import AsyncSessionLocal
from app.models.company import Company
from app.models.device import Device
from app.models.enums import DeviceStatus, RecordingStatus
from app.models.recording import Recording

logger = logging.getLogger("tasks")

OFFLINE_AFTER_SECONDS = 300  # 5 daqiqa heartbeat bo'lmasa — offline
CHECK_INTERVAL_SECONDS = 60
RETENTION_INTERVAL_SECONDS = 3600  # har soatda eski yozuvlarni tekshiramiz


async def offline_watcher(stop: asyncio.Event) -> None:
    while not stop.is_set():
        try:
            async with AsyncSessionLocal() as db:
                threshold = datetime.now(timezone.utc) - timedelta(
                    seconds=OFFLINE_AFTER_SECONDS
                )
                await db.execute(
                    update(Device)
                    .where(
                        Device.status == DeviceStatus.online,
                        Device.last_seen < threshold,
                    )
                    .values(status=DeviceStatus.offline)
                )
                await db.commit()
        except Exception as exc:  # noqa: BLE001
            logger.warning("offline_watcher xato: %s", exc)
        try:
            await asyncio.wait_for(stop.wait(), timeout=CHECK_INTERVAL_SECONDS)
        except asyncio.TimeoutError:
            pass


async def retention_worker(stop: asyncio.Event) -> None:
    """Kompaniya retention_days > 0 bo'lsa, eski yozuvlarni o'chiradi. 0 = cheksiz."""
    while not stop.is_set():
        try:
            async with AsyncSessionLocal() as db:
                companies = (
                    await db.execute(
                        select(Company).where(Company.retention_days > 0)
                    )
                ).scalars().all()
                for company in companies:
                    cutoff = datetime.now(timezone.utc) - timedelta(
                        days=company.retention_days
                    )
                    old = (
                        await db.execute(
                            select(Recording).where(
                                Recording.company_id == company.id,
                                Recording.status == RecordingStatus.uploaded,
                                Recording.started_at < cutoff,
                            )
                        )
                    ).scalars().all()
                    for rec in old:
                        try:
                            storage.remove_object(rec.storage_key)
                        except Exception:  # noqa: BLE001
                            pass
                        rec.status = RecordingStatus.deleted
                    if old:
                        logger.info(
                            "retention: %s — %d yozuv o'chirildi", company.name, len(old)
                        )
                await db.commit()
        except Exception as exc:  # noqa: BLE001
            logger.warning("retention_worker xato: %s", exc)
        try:
            await asyncio.wait_for(stop.wait(), timeout=RETENTION_INTERVAL_SECONDS)
        except asyncio.TimeoutError:
            pass
