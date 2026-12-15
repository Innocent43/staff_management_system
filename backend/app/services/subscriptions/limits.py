
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.models.business import Business
from app.models.enums import MembershipStatus, Role
from app.models.membership import Membership
from app.models.workplace_qr import WorkplaceQR
from app.services.subscriptions.access import (
    get_subscription_context,
    require_feature,
)


def lock_business_for_update(
    db: Session,
    business_id: int,
) -> None:
    """
    Lock the business row until the current transaction finishes.

    All operations that consume employee or workplace capacity
    for this business must acquire this lock first.
    """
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


def _get_plan_limits(
    db: Session,
    business_id: int,
) -> tuple[int | None, int | None]:
    context = get_subscription_context(db, business_id)

    if context is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your business does not have a subscription.",
        )

    subscription, plan = context

    if subscription.status not in {
        "trialing",
        "active",
    }:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your subscription does not allow this operation.",
        )

    return plan.max_employees, plan.max_workplaces


def ensure_employee_capacity(
    db: Session,
    business_id: int,
    exclude_membership_id: int | None = None,
) -> None:
    """
    Ensure another employee/manager seat is available.

    The caller must lock the business row first and keep the
    same transaction open until the membership is saved.

    Active memberships and unexpired invitations consume seats.
    Owners and deactivated memberships do not.
    """
    max_employees, _ = _get_plan_limits(db, business_id)

    if max_employees is None:
        return

    employee_roles = (Role.employee, Role.manager)
    now = datetime.now(timezone.utc)

    seat_condition = or_(
        and_(
            Membership.status == MembershipStatus.active,
            Membership.role.in_(employee_roles),
        ),
        and_(
            Membership.status == MembershipStatus.invited,
            Membership.role.in_(employee_roles),
            Membership.invite_expires_at > now,
        ),
    )

    query = select(func.count(Membership.id)).where(
        Membership.business_id == business_id,
        seat_condition,
    )

    if exclude_membership_id is not None:
        query = query.where(
            Membership.id != exclude_membership_id
        )

    current_seats = db.scalar(query) or 0

    if current_seats >= max_employees:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                f"Your plan allows a maximum of "
                f"{max_employees} employees and managers. "
                "Upgrade your subscription to add more."
            ),
        )


def ensure_workplace_capacity(
    db: Session,
    business_id: int,
) -> None:
    """
    Enforce both the workplace count and multiple-workplace feature.

    The caller must lock the business row first.
    """
    _, max_workplaces = _get_plan_limits(db, business_id)

    current_workplaces = db.scalar(
        select(func.count(WorkplaceQR.id)).where(
            WorkplaceQR.business_id == business_id
        )
    ) or 0

    # Enforce the numeric plan limit first.
    if (
        max_workplaces is not None
        and current_workplaces >= max_workplaces
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                f"Your plan allows a maximum of "
                f"{max_workplaces} workplaces. "
                "Upgrade your subscription to add more."
            ),
        )

    # The first workplace is allowed without this feature.
    # Additional workplaces require the feature flag.
    if current_workplaces >= 1:
        require_feature(
            db,
            business_id,
            "multiple_workplaces",
        )