
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class PlatformSettingUpdate(BaseModel):
    value: dict[str, Any] = Field(default_factory=dict)
    description: str | None = Field(default=None, max_length=500)


class PlatformSettingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    key: str
    value: dict[str, Any]
    description: str | None
    updated_by_admin_id: int | None
    created_at: datetime
    updated_at: datetime
