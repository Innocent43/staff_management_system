from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.security.platform_admin_dependencies import get_current_platform_admin
from app.schemas.platform_user import PlatformUserListOut,PlatformUserDetailOut,PlatformUserDeleteRequest
from app.services.platform_user_service import list_users,get_user_detail,set_user_status,delete_user


router = APIRouter(
    prefix="/platform-admin/users",
    tags=["Platform Admin - Users"],
)


@router.get("/", response_model=PlatformUserListOut)
def get_users(
    search: str | None = None,
    is_active: bool | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    admin=Depends(get_current_platform_admin),
):
    return list_users(
        db=db,
        search=search,
        is_active=is_active,
        limit=limit,
        offset=offset,
    )


@router.get("/{user_id}", response_model=PlatformUserDetailOut)
def get_user(
    user_id: int,
    db: Session = Depends(get_db),
    admin=Depends(get_current_platform_admin),
):
    return get_user_detail(db=db, user_id=user_id)



@router.post("/{user_id}/deactivate")
def deactivate_user(
    user_id: int,
    db: Session = Depends(get_db),
    admin=Depends(get_current_platform_admin),
):
    return set_user_status(
        db=db,
        user_id=user_id,
        is_active=False,
        admin_id=admin.id,
    )


@router.post("/{user_id}/reactivate")
def reactivate_user(
    user_id: int,
    db: Session = Depends(get_db),
    admin=Depends(get_current_platform_admin),
):
    return set_user_status(
        db=db,
        user_id=user_id,
        is_active=True,
        admin_id=admin.id,
    )


@router.delete("/{user_id}")
def remove_user(
    user_id: int,
    payload: PlatformUserDeleteRequest,
    db: Session = Depends(get_db),
    admin=Depends(get_current_platform_admin),
):
    return delete_user(
        db=db,
        admin_id=admin.id,
        user_id=user_id,
        confirm_email=payload.confirm_email,
    )