
import json

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db
from app.services.bachs_webhook_service import verify_bachs_signature
from app.services.bachs_event_service import process_bachs_event


router = APIRouter(
    prefix="/webhooks/bachs",
    tags=["Payment Webhooks"],
)


@router.post("")
async def receive_bachs_webhook(
    request: Request,
    db: Session = Depends(get_db),
):
    raw_body = await request.body()

    signature = request.headers.get("x-bachs-signature-v2")

    if not verify_bachs_signature(
        raw_body=raw_body,
        signature=signature,
        signing_secret=settings.bachs_webhook_secret,
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Bachs webhook signature.",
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

    # Event processing will be connected in the next step.
    return process_bachs_event(
    db=db,
    payload=payload,
    )
