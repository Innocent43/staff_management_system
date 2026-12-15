
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.enums import Role
from app.models.membership import Membership
from app.schemas.checkout import CheckoutCreate, CheckoutOut
from app.security.dependencies import require_roles
from app.services.paystack_service import create_paystack_checkout
from app.services.bachs_service import create_bachs_checkout


router = APIRouter(
    prefix="/subscriptions",
    tags=["Subscription Checkout"],
)


@router.post(
    "/checkout",
    response_model=CheckoutOut,
    status_code=status.HTTP_201_CREATED,
)
def create_checkout(
    payload: CheckoutCreate,
    db: Session = Depends(get_db),
    membership: Membership = Depends(require_roles(Role.owner)),
):
    if payload.provider == "paystack":
        return create_paystack_checkout(
            db=db,
            membership=membership,
            price_id=payload.price_id,
        )

    if payload.provider == "bachs":
        return create_bachs_checkout(
            db=db,
            membership=membership,
            price_id=payload.price_id,
        )

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Unsupported payment provider.",
    )
