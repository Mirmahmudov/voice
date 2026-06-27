from pydantic import BaseModel, EmailStr

from app.models.enums import UserRole


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: int
    email: str  # chiqishda qayta tekshirmaymiz (.local kabi domenlar uchun)
    full_name: str | None
    role: UserRole
    company_id: int | None
    is_active: bool

    model_config = {"from_attributes": True}
