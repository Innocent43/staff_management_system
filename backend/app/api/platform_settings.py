
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.platform_admin import PlatformAdmin
from app.schemas.platform_settings import (
    PlatformSettingOut,
    PlatformSettingUpdate,
)
from app.security.platform_admin_dependencies import (
    get_current_platform_admin,
)
from app.services.platform_settings_service import (
    get_platform_setting,
    list_platform_settings,
    update_platform_setting,
)

router = APIRouter(
    prefix="/platform-admin/settings",
    tags=["Platform Admin Settings"],
)


@router.get("", response_model=list[PlatformSettingOut])
def get_settings(
    db: Session = Depends(get_db),
    admin: PlatformAdmin = Depends(get_current_platform_admin),
):
    return list_platform_settings(db)


@router.get("/{key}", response_model=PlatformSettingOut)
def get_setting(
    key: str,
    db: Session = Depends(get_db),
    admin: PlatformAdmin = Depends(get_current_platform_admin),
):
    return get_platform_setting(db, key)


@router.put("/{key}", response_model=PlatformSettingOut)
def save_setting(
    key: str,
    payload: PlatformSettingUpdate,
    db: Session = Depends(get_db),
    admin: PlatformAdmin = Depends(get_current_platform_admin),
):
    return update_platform_setting(
        db=db,
        admin_id=admin.id,
        key=key,
        value=payload.value,
        description=payload.description,
    )
