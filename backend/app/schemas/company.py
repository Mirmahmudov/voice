from pydantic import BaseModel, EmailStr


class CompanyCreate(BaseModel):
    name: str
    # Birinchi admin
    admin_email: EmailStr
    admin_password: str
    admin_full_name: str | None = None


class CompanyUpdate(BaseModel):
    name: str | None = None
    is_active: bool | None = None
    segment_seconds: int | None = None
    retention_days: int | None = None


class CompanyOut(BaseModel):
    id: int
    name: str
    is_active: bool
    segment_seconds: int
    retention_days: int
    telegram_chat_id: str | None = None
    telegram_link_code: str | None = None

    model_config = {"from_attributes": True}
