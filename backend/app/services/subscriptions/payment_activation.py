
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.business import Business
from app.models.business_subscription import BusinessSubscription
from app.models.enums import PaymentStatus, SubscriptionStatus
from app.models.payment_transaction import PaymentTransaction
from app.models.subscription_plan import SubscriptionPlan, SubscriptionPrice
from app.services.subscriptions.periods import add_billing_interval


def activate_verified_payment(
    db: Session,
    *,
    payment_id: int,
    paid_at: datetime,
    verified_amount_minor: int,
    verified_currency: str,
    payment_method: str | None = None,
    provider_transaction_id: str | None = None,
) -> PaymentTransaction:
    """
    Activate a subscription only after a provider independently verifies payment.
    """

    try:
        # First load the payment to identify the business.
        payment = db.get(PaymentTransaction, payment_id)

        if payment is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment record not found.",
            )

        # Lock the business and subscription to prevent concurrent activations.
        business = db.scalar(
            select(Business)
            .where(Business.id == payment.business_id)
            .with_for_update()
        )

        if business is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Business not found.",
            )

        subscription = db.scalar(
            select(BusinessSubscription)
            .where(
                BusinessSubscription.business_id == payment.business_id
            )
            .with_for_update()
        )

        if subscription is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Business subscription not found.",
            )

        # Reload the payment under a row lock.
        payment = db.scalar(
            select(PaymentTransaction)
            .where(PaymentTransaction.id == payment_id)
            .with_for_update()
        )

        # Duplicate successful notifications must not extend the period again.
        if payment is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payment record not found.",
            )

        if payment.status == PaymentStatus.succeeded:
            db.commit()
            db.refresh(payment)
            return payment

        if payment.status != PaymentStatus.pending:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This payment is not pending.",
            )

        normalized_currency = verified_currency.strip().upper()

        if (
            payment.amount_minor != verified_amount_minor
            or payment.currency.upper() != normalized_currency
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Verified payment amount or currency does not match.",
            )

        # The price and plan IDs were saved when checkout was created.
        provider_data = payment.provider_data or {}
        price_id = provider_data.get("price_id")
        plan_id = provider_data.get("plan_id")

        price = db.get(SubscriptionPrice, price_id) if price_id else None
        plan = db.get(SubscriptionPlan, plan_id) if plan_id else None

        if (
            price is None
            or plan is None
            or price.plan_id != plan.id
            or price.amount_minor != payment.amount_minor
            or price.currency.upper() != payment.currency.upper()
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="The payment's original subscription price could not be validated.",
            )

        if payment.subscription_id != subscription.id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Payment does not belong to this subscription.",
            )

        if paid_at.tzinfo is None:
            paid_at = paid_at.replace(tzinfo=timezone.utc)
        else:
            paid_at = paid_at.astimezone(timezone.utc)

        # Renew the existing period only for the same plan and price.
        same_subscription = (
            subscription.plan_id == plan.id
            and subscription.price_id == price.id
        )

        if (
            same_subscription
            and subscription.current_period_ends_at is not None
            and subscription.current_period_ends_at > paid_at
        ):
            period_start = subscription.current_period_ends_at
        else:
            period_start = paid_at

        period_end = add_billing_interval(
            period_start,
            price.billing_interval.value,
        )

        # Mark the payment successful and activate the subscription together.
        payment.status = PaymentStatus.succeeded
        payment.paid_at = paid_at
        payment.payment_method = payment_method

        payment.provider_data = {
            **provider_data,
            "verified": True,
            "provider_transaction_id": provider_transaction_id,
        }

        subscription.plan_id = plan.id
        subscription.price_id = price.id
        subscription.status = SubscriptionStatus.active
        subscription.payment_provider = payment.payment_provider
        subscription.billing_method = payment_method or "online"
        subscription.trial_starts_at = None
        subscription.trial_ends_at = None
        subscription.current_period_starts_at = period_start
        subscription.current_period_ends_at = period_end
        subscription.cancel_at_period_end = False
        subscription.canceled_at = None

        db.commit()
        db.refresh(payment)

        return payment

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()
        raise
