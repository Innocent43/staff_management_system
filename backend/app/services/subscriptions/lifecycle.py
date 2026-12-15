
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.business_subscription import BusinessSubscription
from app.models.enums import SubscriptionStatus
from app.models.platform_audit_log import PlatformAuditLog
from app.models.platform_setting import PlatformSetting
from app.models.subscription_plan import SubscriptionPlan


def _get_subscription_defaults(db: Session) -> dict:
    setting = db.scalar(
        select(PlatformSetting).where(
            PlatformSetting.key == "subscription_defaults"
        )
    )

    if setting is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Subscription defaults have not been configured",
        )

    defaults = setting.value

    if not isinstance(defaults, dict):
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Subscription defaults configuration is invalid",
        )

    if not defaults.get("trial_plan_code") or not defaults.get("free_plan_code"):
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Trial and Free plan codes must be configured",
        )

    return defaults


def create_initial_subscription(
    db: Session,
    business_id: int,
) -> BusinessSubscription:
    """
    Create a trial subscription during business registration.

    This function deliberately does not commit.
    The registration service owns the transaction.
    """
    defaults = _get_subscription_defaults(db)

    trial_plan = db.scalar(
        select(SubscriptionPlan).where(
            SubscriptionPlan.code == defaults["trial_plan_code"],
            SubscriptionPlan.is_active.is_(True),
        )
    )

    if trial_plan is None or trial_plan.trial_days <= 0:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="A valid trial plan has not been configured",
        )

    now = datetime.now(timezone.utc)
    trial_ends_at = now + timedelta(days=trial_plan.trial_days)

    subscription = BusinessSubscription(
        business_id=business_id,
        plan_id=trial_plan.id,
        status=SubscriptionStatus.trialing,
        trial_starts_at=now,
        trial_ends_at=trial_ends_at,
        current_period_starts_at=now,
        current_period_ends_at=trial_ends_at,
    )

    db.add(subscription)
    db.flush()

    return subscription


def expire_trial_subscriptions(
    db: Session,
    batch_size: int = 100,
) -> int:
    """
    Move expired trial subscriptions to the configured Free plan.

    Intended to run periodically through a background worker.
    Returns the number of subscriptions downgraded.
    """
    defaults = _get_subscription_defaults(db)

    free_plan = db.scalar(
        select(SubscriptionPlan).where(
            SubscriptionPlan.code == defaults["free_plan_code"],
            SubscriptionPlan.is_active.is_(True),
        )
    )

    if free_plan is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="A valid Free plan has not been configured",
        )

    now = datetime.now(timezone.utc)

    expired_subscriptions = db.scalars(
        select(BusinessSubscription)
        .where(
            BusinessSubscription.status == SubscriptionStatus.trialing,
            BusinessSubscription.trial_ends_at <= now,
        )
        .order_by(BusinessSubscription.trial_ends_at)
        .limit(batch_size)
        .with_for_update(skip_locked=True)
    ).all()

    downgraded_count = 0

    try:
        for subscription in expired_subscriptions:
            old_plan_id = subscription.plan_id

            subscription.plan_id = free_plan.id
            subscription.price_id = None
            subscription.status = SubscriptionStatus.active

            subscription.trial_starts_at = None
            subscription.trial_ends_at = None
            subscription.current_period_starts_at = None
            subscription.current_period_ends_at = None

            subscription.cancel_at_period_end = False
            subscription.canceled_at = None

            db.add(
                PlatformAuditLog(
                    actor_admin_id=None,
                    action="subscription.trial_expired",
                    entity_type="business_subscription",
                    entity_id=subscription.id,
                    details={
                        "business_id": subscription.business_id,
                        "old_plan_id": old_plan_id,
                        "new_plan_id": free_plan.id,
                        "new_plan_code": free_plan.code,
                    },
                )
            )

            downgraded_count += 1

        if downgraded_count:
            db.commit()

    except Exception:
        db.rollback()
        raise

    return downgraded_count
