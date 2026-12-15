
import logging
import hashlib
import json
from datetime import datetime, timezone

import httpx
from fastapi import HTTPException, status
from sqlalchemy import select,update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from urllib.parse import quote
from app.models.payment_transaction import PaymentTransaction
from app.models.payment_webhook_event import PaymentWebhookEvent
from app.services.subscriptions.payment_activation import (
    activate_verified_payment,
)

logger = logging.getLogger(__name__)


def _parse_provider_datetime(value: str | None) -> datetime:
    if not value:
        return datetime.now(timezone.utc)

    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Paystack returned an invalid payment date.",
        )

    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)

    return parsed.astimezone(timezone.utc)


def process_paystack_event(
    db: Session,
    payload: dict,
) -> dict:
    """Record a Paystack event and activate only independently verified payments."""

    event_type = payload.get("event")
    data = payload.get("data") or {}

    if not isinstance(event_type, str) or not isinstance(data, dict):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Paystack event payload.",
        )

    reference = data.get("reference")
    if reference is not None and not isinstance(reference, str):
        raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Invalid Paystack payment reference.",
        )

    # Use stable transaction details to deduplicate provider notifications.
    provider_transaction_id = data.get("id")
    if provider_transaction_id is not None:
        event_id = f"{event_type}:{provider_transaction_id}"
    elif reference:
        event_id = f"{event_type}:{reference}"
    else:
        payload_hash = hashlib.sha256(
            json.dumps(payload, sort_keys=True).encode("utf-8")
        ).hexdigest()
        event_id = f"{event_type}:{payload_hash}"

    event = PaymentWebhookEvent(
        payment_provider="paystack",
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

        existing = db.scalar(
            select(PaymentWebhookEvent).where(
                PaymentWebhookEvent.payment_provider == "paystack",
                PaymentWebhookEvent.provider_event_id == event_id,
            )
        )

        if existing is not None and existing.processed_at is not None:
            return {"received": True, "duplicate": True}

        event = existing

        if event is None:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Could not record Paystack event.",
            )

    db.execute(
        update(PaymentWebhookEvent)
        .where(PaymentWebhookEvent.id == event.id)
        .values(
            attempts=PaymentWebhookEvent.attempts + 1,
            processing_error=None,
        )
        )
    db.commit()

    try:
        # Other event types are recorded but cannot activate subscriptions.
        if event_type != "charge.success":
            event.processed_at = datetime.now(timezone.utc)
            db.commit()
            return {"received": True, "processed": True}

        if not reference or not settings.paystack_secret_key:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Missing payment reference or Paystack configuration.",
            )

        payment = db.scalar(
            select(PaymentTransaction).where(
                PaymentTransaction.payment_provider == "paystack",
                PaymentTransaction.provider_payment_id == reference,
            )
        )

        if payment is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Matching StaffTrack payment was not found.",
            )

        # Never trust the webhook payload alone.
        safe_reference = quote(reference, safe="")

        response = httpx.get(
            f"https://api.paystack.co/transaction/verify/{safe_reference}",
            headers={
                "Authorization": f"Bearer {settings.paystack_secret_key}",
            },
            timeout=settings.payment_request_timeout_seconds,
        )
        response.raise_for_status()

        try:
            result = response.json()
        except ValueError:
            raise HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail="Paystack returned invalid JSON.",
            )

        if not isinstance(result, dict) or not result.get("status"):
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Paystack transaction verification failed.",
            )

        verified = result.get("data")

        if not isinstance(verified, dict):
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Paystack returned an invalid verification response.",
            )

        verified_amount = verified.get("amount")
        verified_currency = verified.get("currency")

        if (
            verified.get("status") != "success"
            or verified.get("reference") != reference
            or isinstance(verified_amount, bool)
            or not isinstance(verified_amount, int)
            or not isinstance(verified_currency, str)
            or not verified_currency.strip()
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Paystack payment verification details are invalid.",
            )
        

        paid_at = _parse_provider_datetime(verified.get("paid_at"))

        activate_verified_payment(
            db,
            payment_id=payment.id,
            paid_at=paid_at,
            verified_amount_minor=verified_amount,
            verified_currency=verified_currency,
            payment_method=verified.get("channel"),
            provider_transaction_id=str(verified.get("id"))
            if verified.get("id") is not None
            else None,
        )

        # Save the provider's verified response for audit and troubleshooting.
        payment = db.get(PaymentTransaction, payment.id)
        payment.provider_data = {
            **(payment.provider_data or {}),
            "paystack_verification": verified,
        }
        db.commit()

        event.processed_at = datetime.now(timezone.utc)
        event.processing_error = None
        db.commit()

        return {"received": True, "processed": True}

    except Exception as exc:
        db.rollback()

        event = db.get(PaymentWebhookEvent, event.id)
        if event is not None:
            event.processing_error = str(exc)[:1000]
            db.commit()

        logger.exception("Paystack webhook processing failed.")

        raise
