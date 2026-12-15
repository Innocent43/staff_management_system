
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.platform_admin import PlatformAdmin
from app.schemas.platform_payment import (
    ManualPaymentRecord,
    ManualPaymentRecordOut,
)
from app.security.platform_admin_dependencies import (
    get_current_platform_admin,
)
from app.services.platform_payment_service import (
    record_manual_payment,
)


router = APIRouter(
    prefix="/platform-admin/payments",
    tags=["Platform Admin Payments"],
)


@router.post(
    "/manual",
    response_model=ManualPaymentRecordOut,
    status_code=status.HTTP_201_CREATED,
)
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
