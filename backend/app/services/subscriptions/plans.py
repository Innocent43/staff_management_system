
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.platform_audit_log import PlatformAuditLog
from app.models.subscription_plan import SubscriptionPlan, SubscriptionPrice
from app.schemas.subscription import (
    SubscriptionPlanCreate,
    SubscriptionPlanUpdate,
    SubscriptionPriceCreate,
    SubscriptionPriceUpdate,
)


def _write_audit(
    db: Session,
    admin_id: int,
    action: str,
    entity_type: str,
    entity_id: int,
    details: dict[str, Any] | None = None,
) -> None:
    db.add(
        PlatformAuditLog(
            actor_admin_id=admin_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            details=details,
        )
    )


def list_plans(db: Session, include_inactive: bool = False) -> list[SubscriptionPlan]:
    query = select(SubscriptionPlan)

    if not include_inactive:
        query = query.where(
            SubscriptionPlan.is_active.is_(True),
            SubscriptionPlan.is_public.is_(True),
        )

    query = query.order_by(SubscriptionPlan.sort_order, SubscriptionPlan.id)

    return list(db.scalars(query).all())


def get_plan(db: Session, plan_id: int) -> SubscriptionPlan:
    plan = db.get(SubscriptionPlan, plan_id)

    if plan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscription plan not found",
        )

    return plan


def list_plan_prices(
    db: Session,
    plan_id: int,
    include_inactive: bool = False,
) -> list[SubscriptionPrice]:
    get_plan(db, plan_id)

    query = select(SubscriptionPrice).where(
        SubscriptionPrice.plan_id == plan_id
    )

    if not include_inactive:
        query = query.where(SubscriptionPrice.is_active.is_(True))

    query = query.order_by(
        SubscriptionPrice.currency,
        SubscriptionPrice.billing_interval,
    )

    return list(db.scalars(query).all())


def create_plan(
    db: Session,
    admin_id: int,
    data: SubscriptionPlanCreate,
) -> SubscriptionPlan:
    existing = db.scalar(
        select(SubscriptionPlan).where(
            SubscriptionPlan.code == data.code.strip().lower()
        )
    )

    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A plan with this code already exists",
        )

    plan = SubscriptionPlan(
        **data.model_dump(exclude={"code"}),
        code=data.code.strip().lower(),
    )

    db.add(plan)

    try:
        db.flush()

        _write_audit(
            db,
            admin_id=admin_id,
            action="subscription_plan.created",
            entity_type="subscription_plan",
            entity_id=plan.id,
            details={"code": plan.code, "name": plan.name},
        )

        db.commit()
        db.refresh(plan)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A plan with this code already exists",
        )

    return plan


def update_plan(
    db: Session,
    admin_id: int,
    plan_id: int,
    data: SubscriptionPlanUpdate,
) -> SubscriptionPlan:
    plan = get_plan(db, plan_id)
    changes = data.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No changes provided",
        )

    audit_changes = {}

    for field, new_value in changes.items():
        old_value = getattr(plan, field)

        if old_value != new_value:
            audit_changes[field] = {
                "old": old_value,
                "new": new_value,
            }
            setattr(plan, field, new_value)

    if not audit_changes:
        return plan

    try:
        _write_audit(
            db,
            admin_id=admin_id,
            action="subscription_plan.updated",
            entity_type="subscription_plan",
            entity_id=plan.id,
            details={"changes": audit_changes},
        )

        db.commit()
        db.refresh(plan)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not update subscription plan",
        )

    return plan


def create_plan_price(
    db: Session,
    admin_id: int,
    plan_id: int,
    data: SubscriptionPriceCreate,
) -> SubscriptionPrice:
    plan = get_plan(db, plan_id)

    if not plan.is_active:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot add a price to an inactive plan",
        )

    existing = db.scalar(
        select(SubscriptionPrice).where(
            SubscriptionPrice.plan_id == plan_id,
            SubscriptionPrice.currency == data.currency,
            SubscriptionPrice.billing_interval == data.billing_interval,
        )
    )

    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A price already exists for this currency and billing interval",
        )

    price = SubscriptionPrice(
        plan_id=plan_id,
        **data.model_dump(),
    )

    db.add(price)

    try:
        db.flush()

        _write_audit(
            db,
            admin_id=admin_id,
            action="subscription_price.created",
            entity_type="subscription_price",
            entity_id=price.id,
            details={
                "plan_id": plan_id,
                "currency": price.currency,
                "amount_minor": price.amount_minor,
                "billing_interval": price.billing_interval.value,
            },
        )

        db.commit()
        db.refresh(price)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A price already exists for this currency and billing interval",
        )

    return price


def update_plan_price(
    db: Session,
    admin_id: int,
    price_id: int,
    data: SubscriptionPriceUpdate,
) -> SubscriptionPrice:
    price = db.get(SubscriptionPrice, price_id)

    if price is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscription price not found",
        )

    changes = data.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No changes provided",
        )

    audit_changes = {}

    for field, new_value in changes.items():
        old_value = getattr(price, field)

        if old_value != new_value:
            audit_changes[field] = {
                "old": old_value,
                "new": new_value,
            }
            setattr(price, field, new_value)

    if not audit_changes:
        return price

    try:
        _write_audit(
            db,
            admin_id=admin_id,
            action="subscription_price.updated",
            entity_type="subscription_price",
            entity_id=price.id,
            details={"changes": audit_changes},
        )

        db.commit()
        db.refresh(price)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not update subscription price",
        )

    return price
