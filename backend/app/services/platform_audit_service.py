
from sqlalchemy import select, func
from datetime import datetime
from sqlalchemy.orm import Session, aliased

from app.models.platform_audit_log import PlatformAuditLog
from app.models.platform_admin import PlatformAdmin
from app.models.user import User


def list_audit_logs(
    db: Session,
    action: str | None = None,
    entity_type: str | None = None,
    actor_admin_id: int | None = None,
    limit: int = 50,
    offset: int = 0,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
):
    admin_user = aliased(User)
    actor_user = aliased(User)

    query = (
        select(
            PlatformAuditLog,
            admin_user.full_name.label("actor_admin_name"),
            actor_user.full_name.label("actor_user_name"),
        )
        .outerjoin(
            PlatformAdmin,
            PlatformAuditLog.actor_admin_id == PlatformAdmin.id,
        )
        .outerjoin(
            admin_user,
            PlatformAdmin.user_id == admin_user.id,
        )
        .outerjoin(
            actor_user,
            PlatformAuditLog.actor_user_id == actor_user.id,
        )
    )

    if action:
        query = query.where(PlatformAuditLog.action == action)

    if entity_type:
        query = query.where(PlatformAuditLog.entity_type == entity_type)

    if actor_admin_id is not None:
        query = query.where(
            PlatformAuditLog.actor_admin_id == actor_admin_id
        )

    if start_date:
        query = query.where(
        PlatformAuditLog.created_at >= start_date
    )

    if end_date:
        query = query.where(
        PlatformAuditLog.created_at <= end_date
    )

    total = db.scalar(
        select(func.count()).select_from(query.subquery())
    ) or 0

    rows = db.execute(
        query
        .order_by(PlatformAuditLog.created_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()

    items = [
        {
            "id": log.id,
            "actor_admin_id": log.actor_admin_id,
            "actor_user_id": log.actor_user_id,
            "actor_admin_name": admin_name,
            "actor_user_name": user_name,
            "action": log.action,
            "entity_type": log.entity_type,
            "entity_id": log.entity_id,
            "details": log.details,
            "created_at": log.created_at,
        }
        for log, admin_name, user_name in rows
    ]

    return {
        "items": items,
        "total": total,
        "limit": limit,
        "offset": offset,
    }
