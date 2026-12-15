from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.enums import Role, MembershipStatus


class PlatformUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    profile_image_key: str | None
    is_active: bool
    created_at: datetime
    last_login_at: datetime | None = None
    last_login_ip: str | None = None
    business_count: int = 0


class PlatformUserListOut(BaseModel):
    items: list[PlatformUserOut]
    total: int
    limit: int
    offset: int


class PlatformUserBusinessOut(BaseModel):
    business_id: int
    business_name: str
    role: Role
    membership_status: MembershipStatus
    joined_at: datetime


class PlatformUserDetailOut(PlatformUserOut):
    businesses: list[PlatformUserBusinessOut] = []



class PlatformUserDeleteRequest(BaseModel):
    confirm_email: str