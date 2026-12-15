
import logging
from decimal import Decimal
from uuid import uuid4

import httpx
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.business_subscription import BusinessSubscription
from app.models.enums import PaymentStatus
from app.models.membership import Membership
from app.models.payment_transaction import PaymentTransaction
from app.models.subscription_plan import SubscriptionPlan, SubscriptionPrice


logger = logging.getLogger(__name__)


def create_bachs_checkout(
    db: Session,
    membership: Membership,
    price_id: int,
) -> dict:
    """Create a Bachs hosted checkout session."""

    if not settings.bachs_api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Bachs is not configured.",
        )

    price = db.scalar(
        select(SubscriptionPrice).where(
            SubscriptionPrice.id == price_id,
            SubscriptionPrice.is_active.is_(True),
        )
    )

    if price is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscription price not found or inactive.",
        )

    plan = db.get(SubscriptionPlan, price.plan_id)

    if plan is None or not plan.is_active or not plan.is_public:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This subscription plan is not available.",
        )

    if price.payment_provider and price.payment_provider != "bachs":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This price is not configured for Bachs.",
        )

    subscription = db.scalar(
        select(BusinessSubscription).where(
            BusinessSubscription.business_id == membership.business_id
        )
    )

    if subscription is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Business subscription not found.",
        )

    email = membership.user.email

    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A valid account email is required for payment.",
        )

    reference = f"STF-{uuid4().hex.upper()}"

    payment = PaymentTransaction(
        business_id=membership.business_id,
        subscription_id=subscription.id,
        payment_provider="bachs",
        provider_payment_id=reference,
        amount_minor=price.amount_minor,
        currency=price.currency.upper(),
        status=PaymentStatus.pending,
        description=f"StaffTrack subscription: {plan.name}",
        provider_data={
            "price_id": price.id,
            "plan_id": plan.id,
            "billing_interval": price.billing_interval.value,
        },
    )

    db.add(payment)
    db.commit()
    db.refresh(payment)

    # Bachs raw pricing expects a decimal amount, not kobo/cents.
    amount = format(
        Decimal(price.amount_minor) / Decimal("100"),
        ".2f",
    )

    payload = {
        "pricing": {
            "currency": price.currency.upper(),
            "amount": amount,
        },
        "customer": {
            "email": email,
            "name": membership.user.full_name,
        },
        "reference": reference,
        "metadata": {
            "stafftrack_payment_id": str(payment.id),
            "stafftrack_reference": reference,
        },
    }

    headers = {
    "Authorization": f"Bearer {settings.bachs_api_key}",
    "Content-Type": "application/json",
    "Idempotency-Key": f"stafftrack-checkout-{reference}",
    }

    try:
        response = httpx.post(
            f"{settings.bachs_api_base_url}/v1/checkout-sessions",
            json=payload,
            headers=headers,
            timeout=settings.payment_request_timeout_seconds,
        )

        response.raise_for_status()
        result = response.json()
        data = result.get("data") or result

        checkout_url = data.get("checkout_url")
        checkout_id = data.get("checkout_id")

        if not checkout_url or not checkout_id:
            raise ValueError("Bachs did not return a valid checkout session.")

        payment.provider_data = {
            **(payment.provider_data or {}),
            "checkout_id": checkout_id,
            "checkout_initialized": True,
        }
        db.commit()

        return {
            "payment_id": payment.id,
            "reference": reference,
            "checkout_url": checkout_url,
            "provider": "bachs",
        }

    except (httpx.HTTPError, ValueError) as exc:
        payment.status = PaymentStatus.failed
        payment.provider_data = {
            **(payment.provider_data or {}),
            "checkout_initialized": False,
        }
        db.commit()

        logger.warning(
            "Bachs checkout initialization failed for payment %s: %s",
            payment.id,
            str(exc),
        )

        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not initialize Bachs checkout. Please try again.",
        )
