
from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.enums import PaymentStatus
from app.models.platform_admin import PlatformAdmin
from app.schemas.platform_payment import (
    ManualPaymentRecord,
    ManualPaymentRecordOut,
    PlatformPaymentListOut,
)
from app.security.platform_admin_dependencies import (
    get_current_platform_admin,
)
from app.services.platform_payment_service import record_manual_payment
from app.services.platform_payment_history_service import (
    list_gateway_payments,
)


router = APIRouter(
    prefix="/platform-admin/payments",
    tags=["Platform Admin Payments"],
)


@router.get("", response_model=PlatformPaymentListOut)
def get_payment_history(
    payment_provider: str | None = None,
    payment_status: PaymentStatus | None = None,
    business_id: int | None = Query(default=None, gt=0),
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    admin: PlatformAdmin = Depends(get_current_platform_admin),
):
    return list_gateway_payments(
        db=db,
        payment_provider=payment_provider,
        payment_status=payment_status,
        business_id=business_id,
        date_from=date_from,
        date_to=date_to,
        limit=limit,
        offset=offset,
    )


@router.post("/manual", response_model=ManualPaymentRecordOut)
def add_manual_payment(
    payload: ManualPaymentRecord,
    db: Session = Depends(get_db),
    admin: PlatformAdmin = Depends(get_current_platform_admin),
):
    return record_manual_payment(
        db=db,
        admin_id=admin.id,
        business_id=payload.business_id,
        plan_id=payload.plan_id,
        price_id=payload.price_id,
        amount_minor=payload.amount_minor,
        currency=payload.currency,
        bank_reference=payload.bank_reference,
        paid_at=payload.paid_at,
        notes=payload.notes,
    )
