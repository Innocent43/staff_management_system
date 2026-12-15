from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from datetime import datetime

from app.db.session import get_db
from app.security.platform_admin_dependencies import get_current_platform_admin
from app.schemas.platform_audit import PlatformAuditLogListOut
from app.services.platform_audit_service import list_audit_logs


router = APIRouter(
    prefix="/platform-admin/audit-logs",
    tags=["Platform Admin - Audit Logs"],
)


@router.get("/", response_model=PlatformAuditLogListOut)
def get_audit_logs(
    action: str | None = None,
    entity_type: str | None = None,
    actor_admin_id: int | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    admin=Depends(get_current_platform_admin),
    start_date: datetime | None = None,
    end_date: datetime | None = None,
):
    return list_audit_logs(
        db=db,
        action=action,
        entity_type=entity_type,
        actor_admin_id=actor_admin_id,
        limit=limit,
        offset=offset,
        start_date=start_date,
        end_date=end_date,
    )