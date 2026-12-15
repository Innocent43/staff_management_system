
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field
from app.models.enums import Role, MembershipStatus


class PlatformBusinessOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    timezone: str
    currency: str
    is_suspended: bool
    suspension_reason: str | None
    suspended_at: datetime | None
    created_at: datetime
    updated_at: datetime
    employee_count: int = 0
    manager_count: int = 0


class PlatformBusinessMemberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    full_name: str
    email: str
    role: Role
    status: MembershipStatus
    created_at: datetime


class PlatformBusinessDetailOut(PlatformBusinessOut):
    members: list[PlatformBusinessMemberOut] = []


class PlatformBusinessListOut(BaseModel):
    items: list[PlatformBusinessOut]
    total: int
    limit: int
    offset: int


class BusinessSuspendRequest(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


class BusinessDeleteRequest(BaseModel):
    confirm_name: str = Field(min_length=1, max_length=150)
