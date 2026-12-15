
import json

from fastapi import APIRouter, HTTPException, Request, status,Depends
from sqlalchemy.orm import Session

from app.core.config import settings
from app.services.paystack_webhook_service import (
    verify_paystack_signature,
)
from app.services.paystack_event_service import process_paystack_event
from app.db.session import get_db


router = APIRouter(
    prefix="/webhooks/paystack",
    tags=["Payment Webhooks"],
)


@router.post("")
async def receive_paystack_webhook(request: Request,db: Session = Depends(get_db)):
    # Read the exact bytes Paystack signed. Do not parse JSON first.
    raw_body = await request.body()

    signature = (
        request.headers.get("paystack-signature")
        or request.headers.get("x-paystack-signature")
    )

    if not verify_paystack_signature(
        raw_body=raw_body,
        signature=signature,
        signing_secret=settings.paystack_webhook_secret,
        secret_key=settings.paystack_secret_key,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Paystack webhook signature.",
        )

    try:
        payload = json.loads(raw_body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid webhook JSON.",
        )

    if not isinstance(payload, dict):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid webhook payload.",
        )


    try:
        return process_paystack_event(db=db, payload=payload)
    finally:
        db.close()
