
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.security.platform_admin_dependencies import get_current_platform_admin
from app.schemas.platform_dashboard import PlatformDashboardOut
from app.services.platform_dashboard_service import get_platform_dashboard


router = APIRouter(
    prefix="/platform-admin/dashboard",
    tags=["Platform Admin - Dashboard"],
)


@router.get("/", response_model=PlatformDashboardOut)
def platform_dashboard(
    db: Session = Depends(get_db),
    admin=Depends(get_current_platform_admin),
):
    return get_platform_dashboard(db)
