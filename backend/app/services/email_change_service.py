from datetime import datetime, timezone, timedelta

import logging
from fastapi import HTTPException, status
from redis.exceptions import RedisError
from rq import Retry
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.queue import email_queue
from app.models.user import User
from app.models.email_change_token import EmailChangeToken
from app.security.tokens import generate_email_change_token
from app.services.email_service import send_email_change_verification,send_email_change_notification
from app.models.refresh_session import RefreshSession
from app.security.tokens import hash_email_change_token


logger = logging.getLogger(__name__)

EMAIL_CHANGE_TOKEN_EXPIRE_MINUTES = 15


def request_email_change(
    db: Session,
    user: User,
    new_email: str,
) -> None:
    new_email = new_email.lower()

    if new_email == user.email.lower():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This is already your current email address",
        )

    existing_user = db.scalar(
        select(User).where(User.email == new_email)
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email address is already registered",
        )

    now = datetime.now(timezone.utc)

    # Invalidate previous unused email-change tokens.
    db.execute(
        update(EmailChangeToken)
        .where(
            EmailChangeToken.user_id == user.id,
            EmailChangeToken.used_at.is_(None),
        )
        .values(used_at=now)
    )

    raw_token, token_hash = generate_email_change_token()

    db.add(
        EmailChangeToken(
            user_id=user.id,
            new_email=new_email,
            token_hash=token_hash,
            expires_at=now + timedelta(
                minutes=EMAIL_CHANGE_TOKEN_EXPIRE_MINUTES
            ),
        )
    )

    db.commit()

    verification_link = (
        f"{settings.frontend_url.rstrip('/')}"
        f"/verify-email-change?token={raw_token}"
    )

    try:
        email_queue.enqueue(
            send_email_change_verification,
            new_email,
            user.full_name,
            verification_link,
            retry=Retry(max=3, interval=[10, 60, 300]),
        )
    except RedisError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Verification email could not be queued. Please try again.",
        )



def verify_email_change(
    db: Session,
    raw_token: str,
) -> None:
    now = datetime.now(timezone.utc)

    token = db.scalar(
        select(EmailChangeToken)
        .where(
            EmailChangeToken.token_hash
            == hash_email_change_token(raw_token)
        )
        .with_for_update()
    )

    if (
        token is None
        or token.used_at is not None
        or token.expires_at <= now
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification link",
        )

    user = db.scalar(
        select(User)
        .where(User.id == token.user_id)
        .with_for_update()
    )

    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification link",
        )

    # Check that nobody has registered this email in the meantime.
    existing_user = db.scalar(
        select(User).where(
            User.email == token.new_email,
            User.id != user.id,
        )
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email address is already registered",
        )

    old_email = user.email
    new_email = token.new_email
    full_name = user.full_name

    user.email = new_email
    token.used_at = now

    # Invalidate other pending email-change tokens.
    db.execute(
        update(EmailChangeToken)
        .where(
            EmailChangeToken.user_id == user.id,
            EmailChangeToken.id != token.id,
            EmailChangeToken.used_at.is_(None),
        )
        .values(used_at=now)
    )

    # Revoke all login sessions after changing the account email.
    db.execute(
        update(RefreshSession)
        .where(
            RefreshSession.user_id == user.id,
            RefreshSession.revoked_at.is_(None),
        )
        .values(revoked_at=now)
    )

    db.commit()

        # Notify the old address after the email change is committed.
    try:
        email_queue.enqueue(
            send_email_change_notification,
            old_email,
            full_name,
            new_email,
            retry=Retry(max=3, interval=[10, 60, 300]),
        )
    except RedisError:
        logger.exception(
            "Email changed successfully, but old-address notification "
            "could not be queued for user %s",
            user.id,
        )