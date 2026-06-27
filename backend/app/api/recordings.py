from datetime import datetime

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import func, select

from app.config import settings
from app.core import storage
from app.deps import CurrentUser, DbDep
from app.models.enums import RecordingStatus, UserRole
from app.models.recording import Recording
from app.schemas.recording import RecordingListOut, RecordingOut, RecordingWithUrl

router = APIRouter(prefix="/recordings", tags=["recordings"])


def _scope(stmt, user: CurrentUser):
    if user.role != UserRole.super_admin:
        if user.company_id is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Kompaniya biriktirilmagan")
        stmt = stmt.where(Recording.company_id == user.company_id)
    return stmt


@router.get("", response_model=RecordingListOut)
async def list_recordings(
    user: CurrentUser,
    db: DbDep,
    device_id: int | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    limit: int = Query(50, le=200),
    offset: int = 0,
):
    base = select(Recording).where(Recording.status == RecordingStatus.uploaded)
    base = _scope(base, user)
    if device_id is not None:
        base = base.where(Recording.device_id == device_id)
    if date_from is not None:
        base = base.where(Recording.started_at >= date_from)
    if date_to is not None:
        base = base.where(Recording.started_at <= date_to)

    total = await db.scalar(select(func.count()).select_from(base.subquery()))
    result = await db.execute(
        base.order_by(Recording.started_at.desc()).limit(limit).offset(offset)
    )
    return RecordingListOut(total=total or 0, items=list(result.scalars().all()))


@router.get("/{recording_id}", response_model=RecordingWithUrl)
async def get_recording(recording_id: int, user: CurrentUser, db: DbDep):
    rec = await db.get(Recording, recording_id)
    if not rec or (
        user.role != UserRole.super_admin and rec.company_id != user.company_id
    ):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Yozuv topilmadi")
    # Har doim backend orqali stream (auth bilan, MinIO'ni ochiq qilmaymiz).
    url = f"{settings.API_PREFIX}/recordings/{rec.id}/stream"
    return RecordingWithUrl(
        **RecordingOut.model_validate(rec).model_dump(), play_url=url
    )


@router.get("/{recording_id}/stream")
async def stream_recording(recording_id: int, user: CurrentUser, db: DbDep):
    """Audio baytlarini backend orqali uzatish (local storage yoki himoyalangan tinglash)."""
    rec = await db.get(Recording, recording_id)
    if not rec or (
        user.role != UserRole.super_admin and rec.company_id != user.company_id
    ):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Yozuv topilmadi")
    try:
        data = storage.get_bytes(rec.storage_key)
    except Exception:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Fayl topilmadi")
    return Response(content=data, media_type="audio/ogg")


@router.delete("/{recording_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_recording(recording_id: int, user: CurrentUser, db: DbDep):
    if user.role not in {UserRole.super_admin, UserRole.company_admin}:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ruxsat yetarli emas")
    rec = await db.get(Recording, recording_id)
    if not rec or (
        user.role != UserRole.super_admin and rec.company_id != user.company_id
    ):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Yozuv topilmadi")
    try:
        storage.remove_object(rec.storage_key)
    except Exception:
        pass
    rec.status = RecordingStatus.deleted
    await db.flush()
