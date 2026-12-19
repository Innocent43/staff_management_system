
from datetime import datetime

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.business import Business
from app.models.enums import PaymentStatus
from app.models.payment_transaction import PaymentTransaction


def list_gateway_payments(
    db: Session,
    payment_provider: str | None = None,
    payment_status: PaymentStatus | None = None,
    business_id: int | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    limit: int = 50,
    offset: int = 0,
):
    query = select(PaymentTransaction, Business.name).join(
        Business,
        PaymentTransaction.business_id == Business.id,
    )

    filters = [
        PaymentTransaction.payment_provider.in_(["paystack", "bachs"])
    ]

    if payment_provider:
        if payment_provider not in {"paystack", "bachs"}:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Unsupported payment provider.",
            )
        filters.append(
            PaymentTransaction.payment_provider == payment_provider
        )

    if payment_status is not None:
        filters.append(PaymentTransaction.status == payment_status)

    if business_id is not None:
        filters.append(PaymentTransaction.business_id == business_id)

    if date_from is not None:
        filters.append(PaymentTransaction.created_at >= date_from)

    if date_to is not None:
        filters.append(PaymentTransaction.created_at <= date_to)

    query = query.where(*filters)

    total = db.scalar(
        select(func.count())
        .select_from(PaymentTransaction)
        .where(*filters)
    ) or 0

    rows = db.execute(
        query
        .order_by(PaymentTransaction.created_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()

    items = [
        {
            "id": payment.id,
            "business_id": payment.business_id,
            "business_name": business_name,
            "payment_provider": payment.payment_provider,
            "provider_payment_id": payment.provider_payment_id,
            "amount_minor": payment.amount_minor,
            "currency": payment.currency,
            "status": payment.status,
            "payment_method": payment.payment_method,
            "description": payment.description,
            "paid_at": payment.paid_at,
            "created_at": payment.created_at,
        }
        for payment, business_name in rows
    ]

    return {
        "items": items,
        "total": total,
        "limit": limit,
        "offset": offset,
    }
