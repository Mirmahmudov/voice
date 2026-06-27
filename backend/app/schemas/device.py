from datetime import datetime

from pydantic import BaseModel

from app.models.enums import DeviceStatus, Platform


class DeviceCreate(BaseModel):
    name: str
    platform: Platform
    branch_id: int | None = None
    schedule: dict = {}
    config: dict = {}


class DeviceUpdate(BaseModel):
    name: str | None = None
    branch_id: int | None = None
    is_enabled: bool | None = None
    schedule: dict | None = None
    config: dict | None = None


class DeviceOut(BaseModel):
    id: int
    company_id: int
    branch_id: int | None
    name: str
    platform: Platform
    status: DeviceStatus
    is_enabled: bool
    last_seen: datetime | None
    schedule: dict
    config: dict

    model_config = {"from_attributes": True}


class DeviceCreatedOut(DeviceOut):
    """Yaratilganda token bir marta qaytariladi."""

    device_token: str


class DeviceConfigOut(BaseModel):
    """Agent serverdan oladigan konfiguratsiya."""

    device_id: int
    name: str
    is_enabled: bool
    segment_seconds: int
    schedule: dict
    config: dict
