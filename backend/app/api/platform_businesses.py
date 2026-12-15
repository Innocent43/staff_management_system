from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db

from app.security.platform_admin_dependencies import get_current_platform_admin
from app.schemas.platform_business import PlatformBusinessListOut,PlatformBusinessDetailOut,BusinessSuspendRequest,PlatformBusinessOut,BusinessDeleteRequest

from app.services.platform_business_service import list_businesses,get_business_detail,suspend_business,reactivate_business,delete_business


router = APIRouter(
    prefix="/platform-admin/businesses",
    tags=["Platform Admin - Businesses"],
)


@router.get(
    "",
    response_model=PlatformBusinessListOut,
    dependencies=[Depends(get_current_platform_admin)],
)
def get_businesses(
    search: str | None = Query(default=None, max_length=150),
    is_suspended: bool | None = None,
    limit: int = Query(default=25, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    return list_businesses(
        db=db,
        search=search,
        is_suspended=is_suspended,
        limit=limit,
        offset=offset,
    )


@router.post(
    "/{business_id}/suspend",
    response_model=PlatformBusinessOut,
    dependencies=[Depends(get_current_platform_admin)],
)
def suspend_business_endpoint(
    business_id: int,
    data: BusinessSuspendRequest,
    db: Session = Depends(get_db),
    admin=Depends(get_current_platform_admin),
):
    return suspend_business(
        db=db,
        admin_id=admin.id,
        business_id=business_id,
        reason=data.reason,
    )


@router.post(
    "/{business_id}/reactivate",
    response_model=PlatformBusinessOut,
    dependencies=[Depends(get_current_platform_admin)],
)
def reactivate_business_endpoint(
    business_id: int,
    db: Session = Depends(get_db),
    admin=Depends(get_current_platform_admin),
):
    return reactivate_business(
        db=db,
        admin_id=admin.id,
        business_id=business_id,
    )


@router.get(
    "/{business_id}",
    response_model=PlatformBusinessDetailOut,
    dependencies=[Depends(get_current_platform_admin)],
)
def get_business(
    business_id: int,
    db: Session = Depends(get_db),
):
    return get_business_detail(db, business_id)


@router.delete("/{business_id}")
def delete_business_endpoint(
    business_id: int,
    data: BusinessDeleteRequest,
    db: Session = Depends(get_db),
    admin=Depends(get_current_platform_admin),
):
    return delete_business(
        db=db,
        admin_id=admin.id,
        business_id=business_id,
        confirm_name=data.confirm_name,
    )