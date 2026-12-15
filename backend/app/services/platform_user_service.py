from sqlalchemy import select, func,update
from sqlalchemy.orm import Session
from datetime import datetime, timezone

from app.models.enums import Role
from app.models.platform_admin import PlatformAdmin
from app.models.platform_audit_log import PlatformAuditLog
from app.models.manual_payment_submission import ManualPaymentSubmission
from app.models.employee_profile import EmployeeProfile
from app.models.attendance_event import AttendanceEvent
from app.models.attendance_correction import AttendanceCorrection
from app.models.pay_summary import PaySummary
from app.models.task import Task, TaskAssignment
from app.models.task_comment import TaskComment

from app.models.user import User
from app.models.membership import Membership
from app.models.refresh_session import RefreshSession
from app.models.business import Business
from fastapi import HTTPException, status


def list_users(
    db: Session,
    search: str | None = None,
    is_active: bool | None = None,
    limit: int = 50,
    offset: int = 0,
):
    query = select(User)

    if search:
        term = f"%{search.strip()}%"
        query = query.where(
            (User.full_name.ilike(term))
            | (User.email.ilike(term))
        )

    if is_active is not None:
        query = query.where(User.is_active == is_active)

    total = db.scalar(
        select(func.count()).select_from(query.subquery())
    ) or 0

    users = db.scalars(
        query.order_by(User.created_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()

    items = []

    for user in users:
        last_session = db.scalar(
            select(RefreshSession)
            .where(RefreshSession.user_id == user.id)
            .order_by(RefreshSession.login_at.desc())
            .limit(1)
        )

        business_count = db.scalar(
            select(func.count(Membership.id))
            .where(Membership.user_id == user.id)
        ) or 0

        items.append({
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "profile_image_key": user.profile_image_key,
            "is_active": user.is_active,
            "created_at": user.created_at,
            "last_login_at": last_session.login_at if last_session else None,
            "last_login_ip": last_session.ip_address if last_session else None,
            "business_count": business_count,
        })

    return {
        "items": items,
        "total": total,
        "limit": limit,
        "offset": offset,
    }



def get_user_detail(db: Session, user_id: int):
    user = db.get(User, user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    last_session = db.scalar(
        select(RefreshSession)
        .where(RefreshSession.user_id == user.id)
        .order_by(RefreshSession.login_at.desc())
        .limit(1)
    )

    memberships = db.execute(
        select(Membership, Business.name)
        .join(Business, Membership.business_id == Business.id)
        .where(Membership.user_id == user.id)
        .order_by(Membership.created_at.desc())
    ).all()

    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "profile_image_key": user.profile_image_key,
        "is_active": user.is_active,
        "created_at": user.created_at,
        "last_login_at": last_session.login_at if last_session else None,
        "last_login_ip": last_session.ip_address if last_session else None,
        "business_count": len(memberships),
        "businesses": [
            {
                "business_id": membership.business_id,
                "business_name": business_name,
                "role": membership.role,
                "membership_status": membership.status,
                "joined_at": membership.created_at,
            }
            for membership, business_name in memberships
        ],
    }




def set_user_status(
    db: Session,
    admin_id: int,
    user_id: int,
    is_active: bool,
):
    user = db.scalar(
        select(User)
        .where(User.id == user_id)
        .with_for_update()
    )

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    if user.is_active == is_active:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User already has this status",
        )

    user.is_active = is_active

    action = "user.activated" if is_active else "user.deactivated"

    db.add(
        PlatformAuditLog(
            actor_admin_id=admin_id,
            action=action,
            entity_type="user",
            entity_id=user.id,
            details={"email": user.email},
        )
    )

    if not is_active:
        db.execute(
            update(RefreshSession)
            .where(
                RefreshSession.user_id == user.id,
                RefreshSession.revoked_at.is_(None),
            )
            .values(revoked_at=datetime.now(timezone.utc))
        )

    db.commit()

    return {"message": "User status updated successfully"}




def _get_user_for_deletion(db: Session, user_id: int) -> User:
    user = db.scalar(
        select(User)
        .where(User.id == user_id)
        .with_for_update()
    )

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    return user


def _validate_delete_confirmation(
    user: User,
    confirm_email: str,
) -> None:
    if user.email.lower() != confirm_email.strip().lower():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email confirmation does not match",
        )


def _record_exists(db: Session, model, condition) -> bool:
    return db.scalar(
        select(model.id).where(condition).limit(1)
    ) is not None


def _check_user_deletion_restrictions(
    db: Session,
    user: User,
) -> None:
    if _record_exists(
        db, PlatformAdmin,
        PlatformAdmin.user_id == user.id,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Platform administrator accounts cannot be deleted",
        )

    if _record_exists(
        db, ManualPaymentSubmission,
        ManualPaymentSubmission.submitted_by_user_id == user.id,
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User has manual payment history",
        )

    memberships = select(Membership.id).where(
        Membership.user_id == user.id
    )

    employee_profiles = select(EmployeeProfile.id).where(
        EmployeeProfile.membership_id.in_(memberships)
    )

    if _record_exists(
        db, Membership,
        (Membership.user_id == user.id)
        & (Membership.role == Role.owner),
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Users with business owner memberships cannot be deleted",
        )

    restrictions = [
        (
            AttendanceEvent,
            AttendanceEvent.created_by_id.in_(memberships),
            "attendance events created",
        ),
        (
            AttendanceEvent,
            AttendanceEvent.employee_id.in_(employee_profiles),
            "employee attendance history",
        ),
        (
            AttendanceCorrection,
            AttendanceCorrection.corrected_by_id.in_(memberships),
            "attendance corrections",
        ),
        (
            Task,
            Task.created_by_id.in_(memberships),
            "created tasks",
        ),
        (
            TaskComment,
            TaskComment.author_id.in_(memberships),
            "task comments",
        ),
        (
            PaySummary,
            PaySummary.approved_by_id.in_(memberships),
            "approved payroll records",
        ),
        (
            PaySummary,
            PaySummary.employee_id.in_(employee_profiles),
            "payroll history",
        ),
        (
            TaskAssignment,
            TaskAssignment.employee_id.in_(employee_profiles),
            "task assignments",
        ),
    ]

    for model, condition, description in restrictions:
        if _record_exists(db, model, condition):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"User has protected {description}",
            )


def _write_user_deletion_audit(
    db: Session,
    admin_id: int,
    user: User,
) -> None:
    db.add(
        PlatformAuditLog(
            actor_admin_id=admin_id,
            action="user.deleted",
            entity_type="user",
            entity_id=user.id,
            details={"email": user.email},
        )
    )


def delete_user(
    db: Session,
    admin_id: int,
    user_id: int,
    confirm_email: str,
):
    user = _get_user_for_deletion(db, user_id)

    _validate_delete_confirmation(user, confirm_email)
    _check_user_deletion_restrictions(db, user)
    _write_user_deletion_audit(db, admin_id, user)

    db.delete(user)
    db.commit()

    return {"message": "User deleted successfully"}
