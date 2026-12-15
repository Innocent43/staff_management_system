
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.business_subscription import BusinessSubscription
from app.models.enums import SubscriptionStatus
from app.models.subscription_plan import SubscriptionPlan
from app.services.subscriptions.feature_catalog import FEATURE_CATALOG


def get_subscription_context(
    db: Session,
    business_id: int,
) -> tuple[BusinessSubscription, SubscriptionPlan] | None:
    """
    Return the latest subscription and its plan for a business.

    Returns None if the business has no subscription.
    """
    result = db.execute(
        select(BusinessSubscription, SubscriptionPlan)
        .join(
            SubscriptionPlan,
            BusinessSubscription.plan_id == SubscriptionPlan.id,
        )
        .where(BusinessSubscription.business_id == business_id)
        .order_by(
            BusinessSubscription.created_at.desc(),
            BusinessSubscription.id.desc(),
        )
        .limit(1)
    ).first()

    if result is None:
        return None

    subscription, plan = result
    return subscription, plan


def has_feature(
    db: Session,
    business_id: int,
    feature_code: str,
) -> bool:
    """
    Check whether a business can use a particular subscription feature.
    """
    if feature_code not in FEATURE_CATALOG:
        return False
    context = get_subscription_context(db, business_id)

    if context is None:
        return False

    subscription, plan = context

    if subscription.status not in {
        SubscriptionStatus.trialing,
        SubscriptionStatus.active,
    }:
        return False

    return plan.features.get(feature_code) is True


def require_feature(
    db: Session,
    business_id: int,
    feature_code: str,
) -> None:
    """
    Block an operation when the business lacks the required feature.
    """
    if not has_feature(db, business_id, feature_code):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                f"The '{feature_code}' feature is not available "
                "on your current subscription."
            ),
        )
