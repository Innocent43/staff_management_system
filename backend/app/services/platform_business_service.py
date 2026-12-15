
from datetime import datetime, timezone
from typing import Any

from sqlalchemy.exc import IntegrityError

from app.models.platform_audit_log import PlatformAuditLog

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.attendance_event import AttendanceEvent
from app.models.task import TaskAssignment
from app.models.payment_transaction import PaymentTransaction
from app.models.manual_payment_submission import ManualPaymentSubmission
from app.schemas.platform_business import BusinessDeleteRequest

from app.models.business import Business
from app.models.membership import Membership
from app.models.enums import Role, MembershipStatus

from fastapi import HTTPException, status

from app.models.user import User


def _write_audit(
    db: Session,
    admin_id: int,
    action: str,
    business_id: int,
    details: dict[str, Any] | None = None,
) -> None:
    db.add(
        PlatformAuditLog(
            actor_admin_id=admin_id,
            action=action,
            entity_type="business",
            entity_id=business_id,
            details=details,
        )
    )


def list_businesses(
    db: Session,
    search: str | None = None,
    is_suspended: bool | None = None,
    limit: int = 25,
    offset: int = 0,
):
    filters = []

    if search:
        filters.append(Business.name.ilike(f"%{search.strip()}%"))

    if is_suspended is not None:
        filters.append(Business.is_suspended.is_(is_suspended))

    employee_count = (
        select(func.count(Membership.id))
        .where(
            Membership.business_id == Business.id,
            Membership.role == Role.employee,
            Membership.status == MembershipStatus.active,
        )
        .correlate(Business)
        .scalar_subquery()
    )

    manager_count = (
        select(func.count(Membership.id))
        .where(
            Membership.business_id == Business.id,
            Membership.role == Role.manager,
            Membership.status == MembershipStatus.active,
        )
        .correlate(Business)
        .scalar_subquery()
    )

    total = db.scalar(
        select(func.count(Business.id)).where(*filters)
    ) or 0

    rows = db.execute(
        select(
            Business,
            employee_count.label("employee_count"),
            manager_count.label("manager_count"),
        )
        .where(*filters)
        .order_by(Business.created_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()

    items = [
        {
            "id": business.id,
            "name": business.name,
            "timezone": business.timezone,
            "currency": business.currency,
            "is_suspended": business.is_suspended,
            "suspension_reason": business.suspension_reason,
            "suspended_at": business.suspended_at,
            "created_at": business.created_at,
            "updated_at": business.updated_at,
            "employee_count": employee_count,
            "manager_count": manager_count,
        }
        for business, employee_count, manager_count in rows
    ]

    return {
        "items": items,
        "total": total,
        "limit": limit,
        "offset": offset,
    }



def get_business_detail(db: Session, business_id: int):
    business = db.get(Business, business_id)

    if business is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Business not found",
        )

    employee_count = db.scalar(
        select(func.count(Membership.id)).where(
            Membership.business_id == business_id,
            Membership.role == Role.employee,
            Membership.status == MembershipStatus.active,
        )
    ) or 0

    manager_count = db.scalar(
        select(func.count(Membership.id)).where(
            Membership.business_id == business_id,
            Membership.role == Role.manager,
            Membership.status == MembershipStatus.active,
        )
    ) or 0

    rows = db.execute(
        select(Membership, User)
        .join(User, User.id == Membership.user_id)
        .where(Membership.business_id == business_id)
        .order_by(Membership.created_at.desc())
    ).all()

    members = [
        {
            "id": membership.id,
            "user_id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": membership.role,
            "status": membership.status,
            "created_at": membership.created_at,
        }
        for membership, user in rows
    ]

    return {
        "id": business.id,
        "name": business.name,
        "timezone": business.timezone,
        "currency": business.currency,
        "is_suspended": business.is_suspended,
        "suspension_reason": business.suspension_reason,
        "suspended_at": business.suspended_at,
        "created_at": business.created_at,
        "updated_at": business.updated_at,
        "employee_count": employee_count,
        "manager_count": manager_count,
        "members": members,
    }


def suspend_business(
    db: Session,
    admin_id: int,
    business_id: int,
    reason: str,
):
    business = db.scalar(
        select(Business)
        .where(Business.id == business_id)
        .with_for_update()
    )

    if business is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Business not found",
        )

    if business.is_suspended:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Business is already suspended",
        )

    reason = reason.strip()

    business.is_suspended = True
    business.suspension_reason = reason
    business.suspended_at = datetime.now(timezone.utc)
    business.suspended_by_admin_id = admin_id

    try:
        _write_audit(
            db,
            admin_id=admin_id,
            action="business.suspended",
            business_id=business.id,
            details={"reason": reason},
        )

        db.commit()
        db.refresh(business)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not suspend business",
        )

    return business


def reactivate_business(
    db: Session,
    admin_id: int,
    business_id: int,
):
    business = db.scalar(
        select(Business)
        .where(Business.id == business_id)
        .with_for_update()
    )

    if business is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Business not found",
        )

    if not business.is_suspended:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Business is not suspended",
        )

    old_reason = business.suspension_reason

    business.is_suspended = False
    business.suspension_reason = None
    business.suspended_at = None
    business.suspended_by_admin_id = None

    try:
        _write_audit(
            db,
            admin_id=admin_id,
            action="business.reactivated",
            business_id=business.id,
            details={"previous_reason": old_reason},
        )

        db.commit()
        db.refresh(business)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not reactivate business",
        )

    return business



def delete_business(
    db: Session,
    admin_id: int,
    business_id: int,
    confirm_name: str,
):
    business = db.scalar(
        select(Business)
        .where(Business.id == business_id)
        .with_for_update()
    )

    if business is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Business not found",
        )

    if confirm_name.strip() != business.name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Business name confirmation does not match",
        )

    protected_records = [
        (AttendanceEvent, "attendance events"),
        (TaskAssignment, "task assignments"),
        (PaymentTransaction, "payment transactions"),
        (ManualPaymentSubmission, "manual payment submissions"),
    ]

    for model, label in protected_records:
        exists = db.scalar(
            select(model.id)
            .where(model.business_id == business_id)
            .limit(1)
        )

        if exists is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Cannot delete business with existing {label}",
            )

    business_name = business.name

    try:
        _write_audit(
            db,
            admin_id=admin_id,
            action="business.deleted",
            business_id=business.id,
            details={"business_name": business_name},
        )

        db.delete(business)
        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Business cannot be deleted because related records restrict deletion",
        )

    return {"message": "Business deleted successfully"}