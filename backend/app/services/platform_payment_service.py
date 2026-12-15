
import calendar
import logging

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.business import Business
from app.models.business_subscription import BusinessSubscription
from app.models.enums import PaymentStatus, SubscriptionStatus
from app.models.payment_transaction import PaymentTransaction
from app.models.platform_audit_log import PlatformAuditLog
from app.models.subscription_plan import SubscriptionPlan, SubscriptionPrice


logger = logging.getLogger(__name__)


def _normalize_datetime(value: datetime | None) -> datetime:
    if value is None:
        return datetime.now(timezone.utc)

    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value.astimezone(timezone.utc)


def _add_billing_interval(
    start: datetime,
    interval: str,
) -> datetime:
    if interval == "monthly":
        month_index = start.month
        year = start.year

        if month_index == 12:
            year += 1
            month_index = 1
        else:
            month_index += 1

        day = min(
            start.day,
            calendar.monthrange(year, month_index)[1],
        )

        return start.replace(
            year=year,
            month=month_index,
            day=day,
        )

    if interval == "yearly":
        year = start.year + 1
        day = min(
            start.day,
            calendar.monthrange(year, start.month)[1],
        )

        return start.replace(year=year, day=day)

    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail="Unsupported billing interval.",
    )


def record_manual_payment(
    db: Session,
    *,
    admin_id: int,
    business_id: int,
    plan_id: int,
    price_id: int,
    amount_minor: int,
    currency: str,
    bank_reference: str,
    paid_at: datetime | None = None,
    notes: str | None = None,
) -> PaymentTransaction:
    reference = bank_reference.strip().upper()
    normalized_currency = currency.strip().upper()
    payment_date = _normalize_datetime(paid_at)

    try:
        # Lock the business so concurrent payment operations for it
        # cannot update its subscription simultaneously.
        business = db.scalar(
            select(Business)
            .where(Business.id == business_id)
            .with_for_update()
        )

        if business is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Business not found.",
            )

        plan = db.get(SubscriptionPlan, plan_id)
        price = db.get(SubscriptionPrice, price_id)

        if plan is None or not plan.is_active:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Active subscription plan not found.",
            )

        if price is None or not price.is_active:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Active subscription price not found.",
            )

        if price.plan_id != plan.id:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="The selected price does not belong to this plan.",
            )

        if (
            price.amount_minor != amount_minor
            or price.currency.upper() != normalized_currency
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Payment amount or currency does not match the configured plan price.",
            )

        # The existing unique constraint also protects against
        # duplicate references arriving concurrently.
        duplicate = db.scalar(
            select(PaymentTransaction.id).where(
                PaymentTransaction.payment_provider == "manual",
                PaymentTransaction.provider_payment_id == reference,
            )
        )

        if duplicate is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This bank transfer reference has already been recorded.",
            )

        subscription = db.scalar(
            select(BusinessSubscription)
            .where(BusinessSubscription.business_id == business_id)
            .with_for_update()
        )

        if subscription is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Business subscription not found. Run the subscription backfill first.",
            )

        # Extend an existing subscription only when the customer
        # is renewing the exact same plan and price.
        same_subscription = (
            subscription.plan_id == plan.id
            and subscription.price_id == price.id
        )

        if (
            same_subscription
            and subscription.current_period_ends_at is not None
            and subscription.current_period_ends_at > payment_date
        ):
            period_start = subscription.current_period_ends_at
        else:
            period_start = payment_date

        period_end = _add_billing_interval(
            period_start,
            price.billing_interval.value,
        )

        payment = PaymentTransaction(
            business_id=business_id,
            subscription_id=subscription.id,
            payment_provider="manual",
            provider_payment_id=reference,
            amount_minor=amount_minor,
            currency=normalized_currency,
            status=PaymentStatus.succeeded,
            payment_method="bank_transfer",
            description=f"Manual bank transfer for {plan.name}",
            paid_at=payment_date,
            provider_data={
                "bank_reference": reference,
                "recorded_by_admin_id": admin_id,
                "notes": notes,
            },
        )

        db.add(payment)
        db.flush()

        subscription.plan_id = plan.id
        subscription.price_id = price.id
        subscription.status = SubscriptionStatus.active
        subscription.payment_provider = "manual"
        subscription.billing_method = "bank_transfer"
        subscription.trial_starts_at = None
        subscription.trial_ends_at = None
        subscription.current_period_starts_at = period_start
        subscription.current_period_ends_at = period_end
        subscription.cancel_at_period_end = False
        subscription.canceled_at = None

        db.add(
            PlatformAuditLog(
                actor_admin_id=admin_id,
                action="payment.manual_recorded",
                entity_type="payment_transaction",
                entity_id=payment.id,
                details={
                    "business_id": business_id,
                    "subscription_id": subscription.id,
                    "plan_id": plan.id,
                    "price_id": price.id,
                    "amount_minor": amount_minor,
                    "currency": normalized_currency,
                    "bank_reference": reference,
                    "billing_interval": price.billing_interval.value,
                },
            )
        )

        db.commit()
        db.refresh(payment)

        return payment

    except HTTPException:
        db.rollback()
        raise

    except IntegrityError as exc:
        db.rollback()
        logger.warning(
            "Manual payment recording failed due to a database constraint."
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This payment may already have been recorded. Check the payment history.",
        ) from exc

    except Exception:
        db.rollback()
        logger.exception("Unexpected error recording manual payment.")
        raise
