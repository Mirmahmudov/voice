from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.deps import CurrentUser, DbDep
from app.models.branch import Branch
from app.models.enums import UserRole
from app.schemas.branch import BranchCreate, BranchOut, BranchUpdate

router = APIRouter(prefix="/branches", tags=["branches"])

_WRITERS = {UserRole.super_admin, UserRole.company_admin}


def _require_company(user: CurrentUser) -> int:
    if user.company_id is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Kompaniya biriktirilmagan")
    return user.company_id


@router.post("", response_model=BranchOut)
async def create_branch(payload: BranchCreate, user: CurrentUser, db: DbDep):
    if user.role not in _WRITERS:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ruxsat yetarli emas")
    branch = Branch(
        company_id=_require_company(user), name=payload.name, address=payload.address
    )
    db.add(branch)
    await db.flush()
    return branch


@router.get("", response_model=list[BranchOut])
async def list_branches(user: CurrentUser, db: DbDep):
    stmt = select(Branch).order_by(Branch.id)
    if user.role != UserRole.super_admin:
        stmt = stmt.where(Branch.company_id == _require_company(user))
    result = await db.execute(stmt)
    return result.scalars().all()


@router.patch("/{branch_id}", response_model=BranchOut)
async def update_branch(
    branch_id: int, payload: BranchUpdate, user: CurrentUser, db: DbDep
):
    if user.role not in _WRITERS:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ruxsat yetarli emas")
    branch = await db.get(Branch, branch_id)
    if not branch or (
        user.role != UserRole.super_admin and branch.company_id != user.company_id
    ):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Filial topilmadi")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(branch, k, v)
    await db.flush()
    return branch
