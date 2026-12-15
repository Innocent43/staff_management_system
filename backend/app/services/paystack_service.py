
import logging
from uuid import uuid4

import httpx
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.business_subscription import BusinessSubscription
from app.models.payment_transaction import PaymentTransaction
from app.models.subscription_plan import SubscriptionPlan, SubscriptionPrice
from app.models.enums import PaymentStatus
from app.models.membership import Membership


logger = logging.getLogger(__name__)


def create_paystack_checkout(
    db: Session,
    membership: Membership,
    price_id: int,
) -> dict:
    """
    Create a Paystack hosted checkout session for an authenticated business owner.
    """

    if not settings.paystack_secret_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Paystack is not configured.",
        )

    # Load the selected subscription price.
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

    # Only allow checkout for publicly available plans.
    plan = db.get(SubscriptionPlan, price.plan_id)

    if plan is None or not plan.is_active or not plan.is_public:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This subscription plan is not available.",
        )

    # Prevent using a price explicitly assigned to another provider.
    if price.payment_provider and price.payment_provider != "paystack":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This price is not configured for Paystack.",
        )

    # Get this business's existing subscription.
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

    # Each checkout attempt receives its own unique reference.
    reference = f"STF-{uuid4().hex.upper()}"

    payment = PaymentTransaction(
        business_id=membership.business_id,
        subscription_id=subscription.id,
        payment_provider="paystack",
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

    # Paystack expects the amount in the smallest currency unit.
    payload = {
        "email": email,
        "amount": price.amount_minor,
        "currency": price.currency.upper(),
        "reference": reference,
    }

    headers = {
        "Authorization": f"Bearer {settings.paystack_secret_key}",
        "Content-Type": "application/json",
    }

    try:
        response = httpx.post(
            "https://api.paystack.co/transaction/initialize",
            json=payload,
            headers=headers,
            timeout=settings.payment_request_timeout_seconds,
        )

        response.raise_for_status()
        result = response.json()

        if not result.get("status"):
            raise ValueError("Paystack rejected the checkout request.")

        data = result.get("data") or {}
        checkout_url = data.get("authorization_url")

        if not checkout_url:
            raise ValueError("Paystack did not return a checkout URL.")

        if data.get("reference") != reference:
            raise ValueError("Paystack returned an unexpected payment reference.")

        payment.provider_data = {
            **(payment.provider_data or {}),
            "checkout_initialized": True,
        }
        db.commit()

        return {
            "payment_id": payment.id,
            "reference": reference,
            "checkout_url": checkout_url,
            "provider": "paystack",
        }

    except (httpx.HTTPError, ValueError) as exc:
        payment.status = PaymentStatus.failed
        payment.provider_data = {
            **(payment.provider_data or {}),
            "checkout_initialized": False,
        }
        db.commit()

        logger.warning(
            "Paystack checkout initialization failed for payment %s: %s",
            payment.id,
            str(exc),
        )

        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not initialize Paystack checkout. Please try again.",
        )
