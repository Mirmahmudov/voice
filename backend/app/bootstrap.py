"""Startup yordamchilari: jadvallar, MinIO bucket, birinchi super admin."""
import logging

from sqlalchemy import select

from app.config import settings
from app.core import storage
from app.core.security import hash_password
from app.database import AsyncSessionLocal, Base, engine
from app.models.enums import UserRole
from app.models.user import User

logger = logging.getLogger("bootstrap")


async def init_database() -> None:
    # MVP: jadvallarni avtomatik yaratamiz. (Keyinroq Alembic migratsiyaga o'tamiz.)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Jadvallar tayyor")


def init_storage() -> None:
    try:
        storage.ensure_ready()
        logger.info("Storage tayyor: backend=%s", settings.STORAGE_BACKEND)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Storage tayyorlashda xato: %s", exc)


async def ensure_superadmin() -> None:
    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(User).where(User.email == settings.FIRST_SUPERADMIN_EMAIL)
        )
        if result.scalar_one_or_none():
            return
        admin = User(
            company_id=None,
            email=settings.FIRST_SUPERADMIN_EMAIL,
            password_hash=hash_password(settings.FIRST_SUPERADMIN_PASSWORD),
            full_name="Super Admin",
            role=UserRole.super_admin,
        )
        db.add(admin)
        await db.commit()
        logger.info("Super admin yaratildi: %s", settings.FIRST_SUPERADMIN_EMAIL)
