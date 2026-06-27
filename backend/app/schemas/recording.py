from datetime import datetime

from pydantic import BaseModel

from app.models.enums import RecordingStatus


class RecordingOut(BaseModel):
    id: int
    company_id: int
    device_id: int
    format: str
    size_bytes: int
    duration_sec: float
    started_at: datetime
    ended_at: datetime | None
    status: RecordingStatus
    created_at: datetime

    model_config = {"from_attributes": True}


class RecordingWithUrl(RecordingOut):
    play_url: str


class RecordingListOut(BaseModel):
    total: int
    items: list[RecordingOut]
