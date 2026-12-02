import secrets
import logging

from datetime import datetime, timezone, timedelta

from sqlalchemy import select, update
from sqlalchemy.orm import Session


from app.models.user import User
from app.models.password_reset_token import PasswordResetToken
from app.security.tokens import (
    generate_password_reset_token,
    hash_password_reset_token,
)
from app.security.password import hash_password
from app.services.refresh_session_service import revoke_all_refresh_sessions

from fastapi import HTTPException, status
from app.models.refresh_session import RefreshSession


from app.core.config import settings
from app.services.email_service import send_password_reset_email
from app.core.queue import email_queue
from redis.exceptions import RedisError
from rq import Retry


logger = logging.getLogger(__name__)


RESET_TOKEN_EXPIRE_MINUTES = 15


def create_password_reset_token(
    db: Session,
    user: User,
) -> str:
    now = datetime.now(timezone.utc)

    # Invalidate previous unused reset tokens for this user.
    db.execute(
        update(PasswordResetToken)
        .where(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
        )
        .values(used_at=now)
    )

    raw_token, token_hash = generate_password_reset_token()

    reset_token = PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=now + timedelta(
            minutes=RESET_TOKEN_EXPIRE_MINUTES
        ),
    )

    db.add(reset_token)
    db.commit()

    return raw_token


def request_password_reset(
    db: Session,
    email: str,
) -> None:
    user = db.scalar(
        select(User).where(User.email == email.lower())
    )

    # Always return the same result, whether the account exists or not.
    if user is None or not user.is_active:
        return

    raw_token = create_password_reset_token(db, user)

    reset_link = (
        f"{settings.frontend_url.rstrip('/')}"
        f"/reset-password?token={raw_token}"
    )

    try:
        email_queue.enqueue(
            send_password_reset_email,
            user.email,
            user.full_name,
            reset_link,
            retry=Retry(max=3, interval=[10, 60, 300]),
        )
    except RedisError:
        logger.exception("Could not queue password-reset email")


def reset_password(
    db: Session,
    raw_token: str,
    new_password: str,
) -> None:
    now = datetime.now(timezone.utc)

    # Find and lock the reset token.
    reset_token = db.scalar(
        select(PasswordResetToken)
        .where(
            PasswordResetToken.token_hash
            == hash_password_reset_token(raw_token)
        )
        .with_for_update()
    )

    if (
        reset_token is None
        or reset_token.used_at is not None
        or reset_token.expires_at <= now
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset link",
        )

    user = db.get(User, reset_token.user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired password reset link",
        )

    # Change the password and mark the reset token as used.
    user.password_hash = hash_password(new_password)
    reset_token.used_at = now

    # Log the user out of all devices.
    db.execute(
        update(RefreshSession)
        .where(
            RefreshSession.user_id == user.id,
            RefreshSession.revoked_at.is_(None),
        )
        .values(revoked_at=now)
    )

    db.commit()