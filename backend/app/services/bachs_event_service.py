
import logging
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation

import httpx
from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.payment_transaction import PaymentTransaction
from app.models.payment_webhook_event import PaymentWebhookEvent
from app.services.subscriptions.payment_activation import (
    activate_verified_payment,
)


logger = logging.getLogger(__name__)


def _parse_datetime(value: str) -> datetime:
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except (ValueError, AttributeError):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Bachs returned an invalid payment date.",
        )

    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)

    return parsed.astimezone(timezone.utc)


def _amount_to_minor_units(value: str) -> int:
    try:
        amount = Decimal(value)
        minor_units = amount * Decimal("100")
    except (InvalidOperation, TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Bachs returned an invalid payment amount.",
        )

    if (
        not amount.is_finite()
        or amount <= 0
        or minor_units != minor_units.to_integral_value()
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Bachs returned an unsupported payment amount.",
        )

    return int(minor_units)


def process_bachs_event(
    db: Session,
    payload: dict,
) -> dict:
    """Record Bachs events and activate independently verified payments."""

    event_id = payload.get("id")
    event_type = payload.get("type")
    data = payload.get("data")

    if (
        not isinstance(event_id, str)
        or not event_id.strip()
        or not isinstance(event_type, str)
        or not isinstance(data, dict)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Bachs event payload.",
        )

    event = PaymentWebhookEvent(
        payment_provider="bachs",
        provider_event_id=event_id,
        event_type=event_type,
        payload=payload,
    )

    db.add(event)

    try:
        db.commit()
        db.refresh(event)

    except IntegrityError:
        db.rollback()

        event = db.scalar(
            select(PaymentWebhookEvent).where(
                PaymentWebhookEvent.payment_provider == "bachs",
                PaymentWebhookEvent.provider_event_id == event_id,
            )
        )

        if event is None:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Could not record Bachs event.",
            )

        if event.processed_at is not None:
            return {"received": True, "duplicate": True}

    event_db_id = event.id

    db.execute(
        update(PaymentWebhookEvent)
        .where(PaymentWebhookEvent.id == event_db_id)
        .values(
            attempts=PaymentWebhookEvent.attempts + 1,
            processing_error=None,
        )
    )
    db.commit()

    try:
        # Record unrelated events without activating subscriptions.
        if event_type != "collection.succeeded":
            event = db.get(PaymentWebhookEvent, event_db_id)
            event.processed_at = datetime.now(timezone.utc)
            db.commit()

            return {"received": True, "processed": True}

        reference = data.get("reference")
        charge_id = data.get("charge_id")

        # Some test events do not represent a real payment.
        if not charge_id:
            event = db.get(PaymentWebhookEvent, event_db_id)
            event.processed_at = datetime.now(timezone.utc)
            event.processing_error = "No charge ID; no payment was activated."
            db.commit()

            return {"received": True, "processed": True}

        if (
            not isinstance(reference, str)
            or not reference.strip()
            or not isinstance(charge_id, str)
            or not charge_id.strip()
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Invalid Bachs payment reference or charge ID.",
            )

        if not settings.bachs_api_key:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Bachs is not configured.",
            )

        payment = db.scalar(
            select(PaymentTransaction).where(
                PaymentTransaction.payment_provider == "bachs",
                PaymentTransaction.provider_payment_id == reference,
            )
        )

        if payment is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Matching StaffTrack payment was not found.",
            )

        # Independently retrieve the payment from Bachs.
        response = httpx.get(
            f"{settings.bachs_api_base_url}/v1/payments/{charge_id}",
            headers={
                "Authorization": f"Bearer {settings.bachs_api_key}",
            },
            timeout=settings.payment_request_timeout_seconds,
        )
        response.raise_for_status()

        try:
            result = response.json()
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Bachs returned invalid verification JSON.",
            )

        if not isinstance(result, dict):
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Bachs returned an invalid payment response.",
            )

        verified = result.get("data") or result

        if not isinstance(verified, dict):
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Bachs returned an invalid payment record.",
            )

        verified_payment_id = verified.get("payment_id")
        verified_status = verified.get("status")
        verified_reference = verified.get("reference")
        verified_amount = verified.get("amount")
        verified_currency = verified.get("currency")

        if (
            verified_payment_id != charge_id
            or verified_status != "succeeded"
            or verified_reference != reference
            or not isinstance(verified_amount, str)
            or not isinstance(verified_currency, str)
            or not verified_currency.strip()
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Bachs has not independently confirmed this payment.",
            )

        amount_minor = _amount_to_minor_units(verified_amount)

        paid_at = _parse_datetime(
            verified.get("completed_at") or payload.get("created_at")
        )

        activate_verified_payment(
            db,
            payment_id=payment.id,
            paid_at=paid_at,
            verified_amount_minor=amount_minor,
            verified_currency=verified_currency,
            payment_method=verified.get("payment_method"),
            provider_transaction_id=charge_id,
        )

        # Save the independently verified provider response.
        payment = db.get(PaymentTransaction, payment.id)
        payment.provider_data = {
            **(payment.provider_data or {}),
            "bachs_verification": verified,
        }
        db.commit()

        event = db.get(PaymentWebhookEvent, event_db_id)
        event.processed_at = datetime.now(timezone.utc)
        event.processing_error = None
        db.commit()

        return {"received": True, "processed": True}

    except Exception as exc:
        db.rollback()

        event = db.get(PaymentWebhookEvent, event_db_id)

        if event is not None:
            event.processing_error = str(exc)[:1000]
            db.commit()

        logger.exception("Bachs webhook processing failed.")
        raise
