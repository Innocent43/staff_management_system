from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict


class PlatformAuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    actor_admin_id: int | None
    actor_user_id: int | None
    actor_admin_name: str | None = None
    actor_user_name: str | None = None
    action: str
    entity_type: str
    entity_id: int | None
    details: dict[str, Any] | None
    created_at: datetime


class PlatformAuditLogListOut(BaseModel):
    items: list[PlatformAuditLogOut]
    total: int
    limit: int
    offset: int