import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select

from app.core.security import hash_password
from app.deps import CurrentUser, DbDep, require_roles
from app.models.company import Company
from app.models.enums import UserRole
from app.models.user import User
from app.schemas.company import CompanyCreate, CompanyOut, CompanyUpdate

router = APIRouter(prefix="/companies", tags=["companies"])


def _gen_link_code() -> str:
    return secrets.token_hex(4).upper()  # 8 belgili kod, masalan "A1B2C3D4"


@router.post(
    "",
    response_model=CompanyOut,
    dependencies=[Depends(require_roles(UserRole.super_admin))],
)
async def create_company(payload: CompanyCreate, db: DbDep):
    """Super admin yangi biznes (tenant) va uning birinchi adminini yaratadi."""
    exists = await db.execute(select(User).where(User.email == payload.admin_email))
    if exists.scalar_one_or_none():
        raise HTTPException(status.HTTP_409_CONFLICT, "Bu email allaqachon mavjud")

    company = Company(name=payload.name, telegram_link_code=_gen_link_code())
    db.add(company)
    await db.flush()

    admin = User(
        company_id=company.id,
        email=payload.admin_email,
        password_hash=hash_password(payload.admin_password),
        full_name=payload.admin_full_name,
        role=UserRole.company_admin,
    )
    db.add(admin)
    await db.flush()
    return company


@router.get(
    "",
    response_model=list[CompanyOut],
    dependencies=[Depends(require_roles(UserRole.super_admin))],
)
async def list_companies(db: DbDep):
    result = await db.execute(select(Company).order_by(Company.id))
    return result.scalars().all()


@router.get("/me", response_model=CompanyOut)
async def my_company(user: CurrentUser, db: DbDep):
    """Joriy foydalanuvchining kompaniyasi (sozlamalar bilan)."""
    if user.company_id is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Kompaniya biriktirilmagan")
    company = await db.get(Company, user.company_id)
    # Eski kompaniyalar uchun link kod bo'lmasa — yaratamiz
    if company and not company.telegram_link_code:
        company.telegram_link_code = _gen_link_code()
        await db.flush()
    return company


@router.post("/me/telegram/unlink", response_model=CompanyOut)
async def telegram_unlink(user: CurrentUser, db: DbDep):
    """Telegram ulanishini uzish (yangi kod ham beradi)."""
    if user.role not in {UserRole.company_admin, UserRole.super_admin}:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ruxsat yetarli emas")
    if user.company_id is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Kompaniya biriktirilmagan")
    company = await db.get(Company, user.company_id)
    company.telegram_chat_id = None
    company.telegram_link_code = _gen_link_code()
    await db.flush()
    return company


@router.patch("/{company_id}", response_model=CompanyOut)
async def update_company(company_id: int, payload: CompanyUpdate, user: CurrentUser, db: DbDep):
    # super_admin har qanday, company_admin faqat o'zinikini
    if user.role == UserRole.super_admin:
        pass
    elif user.role == UserRole.company_admin and user.company_id == company_id:
        pass
    else:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ruxsat yetarli emas")

    company = await db.get(Company, company_id)
    if not company:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Kompaniya topilmadi")

    data = payload.model_dump(exclude_unset=True)
    # company_admin is_active'ni o'zgartira olmaydi
    if user.role != UserRole.super_admin:
        data.pop("is_active", None)
    for k, v in data.items():
        setattr(company, k, v)
    await db.flush()
    return company
