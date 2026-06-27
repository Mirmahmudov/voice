from pydantic import BaseModel


class BranchCreate(BaseModel):
    name: str
    address: str | None = None


class BranchUpdate(BaseModel):
    name: str | None = None
    address: str | None = None


class BranchOut(BaseModel):
    id: int
    company_id: int
    name: str
    address: str | None

    model_config = {"from_attributes": True}
