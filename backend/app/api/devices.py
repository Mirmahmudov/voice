from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.core.security import generate_device_token
from app.deps import CurrentUser, DbDep
from app.models.device import Device
from app.models.enums import UserRole
from app.schemas.device import (
    DeviceCreate,
    DeviceCreatedOut,
    DeviceOut,
    DeviceUpdate,
)

router = APIRouter(prefix="/devices", tags=["devices"])

_WRITERS = {UserRole.super_admin, UserRole.company_admin, UserRole.manager}


def _require_company(user: CurrentUser) -> int:
    if user.company_id is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Kompaniya biriktirilmagan")
    return user.company_id


async def _get_owned_device(device_id: int, user: CurrentUser, db: DbDep) -> Device:
    device = await db.get(Device, device_id)
    if not device or (
        user.role != UserRole.super_admin and device.company_id != user.company_id
    ):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Qurilma topilmadi")
    return device


@router.post("", response_model=DeviceCreatedOut)
async def create_device(payload: DeviceCreate, user: CurrentUser, db: DbDep):
    if user.role not in _WRITERS:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ruxsat yetarli emas")
    company_id = _require_company(user)

    device = Device(
        company_id=company_id,
        branch_id=payload.branch_id,
        name=payload.name,
        platform=payload.platform,
        device_token=generate_device_token(),
        schedule=payload.schedule or {},
        config=payload.config or {},
    )
    db.add(device)
    await db.flush()
    return device


@router.get("", response_model=list[DeviceOut])
async def list_devices(user: CurrentUser, db: DbDep):
    stmt = select(Device).order_by(Device.id)
    if user.role != UserRole.super_admin:
        stmt = stmt.where(Device.company_id == _require_company(user))
    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/{device_id}", response_model=DeviceOut)
async def get_device(device_id: int, user: CurrentUser, db: DbDep):
    return await _get_owned_device(device_id, user, db)


@router.patch("/{device_id}", response_model=DeviceOut)
async def update_device(
    device_id: int, payload: DeviceUpdate, user: CurrentUser, db: DbDep
):
    if user.role not in _WRITERS:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ruxsat yetarli emas")
    device = await _get_owned_device(device_id, user, db)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(device, k, v)
    await db.flush()
    return device


@router.post("/{device_id}/rotate-token", response_model=DeviceCreatedOut)
async def rotate_token(device_id: int, user: CurrentUser, db: DbDep):
    if user.role not in _WRITERS:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ruxsat yetarli emas")
    device = await _get_owned_device(device_id, user, db)
    device.device_token = generate_device_token()
    await db.flush()
    return device


@router.delete("/{device_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_device(device_id: int, user: CurrentUser, db: DbDep):
    if user.role not in {UserRole.super_admin, UserRole.company_admin}:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ruxsat yetarli emas")
    device = await _get_owned_device(device_id, user, db)
    await db.delete(device)
