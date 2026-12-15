
import logging
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.platform_admin import PlatformAdmin, PlatformAdminSession
from app.models.user import User
from app.security.password import verify_password
from app.security.tokens import (
    create_platform_admin_access_token,
    generate_refresh_token,
    hash_refresh_token,
)

logger = logging.getLogger(__name__)


def _create_admin_session(
    db: Session,
    admin_id: int,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> str:
    raw_token, token_hash = generate_refresh_token()
    now = datetime.now(timezone.utc)

    session = PlatformAdminSession(
        admin_id=admin_id,
        token_hash=token_hash,
        family_id=uuid4(),
        expires_at=now + timedelta(
            days=settings.refresh_token_expire_days
        ),
        last_used_at=now,
        ip_address=ip_address,
        user_agent=user_agent,
    )

    db.add(session)
    db.commit()

    return raw_token


def login_platform_admin(
    db: Session,
    email: str,
    password: str,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> tuple[PlatformAdmin, str, str]:
    result = db.execute(
        select(PlatformAdmin, User)
        .join(User, User.id == PlatformAdmin.user_id)
        .where(User.email == email.lower())
    ).first()

    if result is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    admin, user = result

    if (
        not admin.is_active
        or not user.is_active
        or not user.password_hash
        or not verify_password(password, user.password_hash)
    ):
        logger.warning(
            "Failed platform admin login attempt"
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    refresh_token = _create_admin_session(
        db,
        admin.id,
        ip_address,
        user_agent,
    )

    access_token = create_platform_admin_access_token(
        user.id,
        admin.id,
    )

    logger.info(
        "Platform admin login: admin_id=%s",
        admin.id,
    )

    return admin, access_token, refresh_token


def rotate_platform_admin_refresh_token(
    db: Session,
    raw_token: str,
) -> tuple[str, str]:
    now = datetime.now(timezone.utc)
    token_hash = hash_refresh_token(raw_token)

    session = db.scalar(
        select(PlatformAdminSession)
        .where(PlatformAdminSession.token_hash == token_hash)
        .with_for_update()
    )

    if session is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    # Reuse of an already-rotated token revokes its entire family.
    if session.used_at is not None:
        db.execute(
            update(PlatformAdminSession)
            .where(
                PlatformAdminSession.family_id == session.family_id
            )
            .values(revoked_at=now)
            .execution_options(synchronize_session=False)
        )
        db.commit()

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token reuse detected. Please log in again.",
        )

    if session.revoked_at is not None or session.expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh session has expired or been revoked",
        )

    result = db.execute(
        select(PlatformAdmin, User)
        .join(User, User.id == PlatformAdmin.user_id)
        .where(
            PlatformAdmin.id == session.admin_id,
        )
        .with_for_update()
    ).first()

    if result is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Platform admin access is no longer active",
        )

    admin, user = result

    if not admin.is_active or not user.is_active:
        db.execute(
            update(PlatformAdminSession)
            .where(
                PlatformAdminSession.family_id == session.family_id
            )
            .values(revoked_at=now)
            .execution_options(synchronize_session=False)
        )
        db.commit()

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Platform admin access is no longer active",
        )

    new_raw_token, new_token_hash = generate_refresh_token()

    replacement = PlatformAdminSession(
        admin_id=session.admin_id,
        token_hash=new_token_hash,
        family_id=session.family_id,
        expires_at=session.expires_at,
        last_used_at=now,
        ip_address=session.ip_address,
        user_agent=session.user_agent,
    )

    db.add(replacement)
    db.flush()

    session.used_at = now
    session.replaced_by_id = replacement.id

    db.commit()

    access_token = create_platform_admin_access_token(
        user.id,
        admin.id,
    )

    return access_token, new_raw_token



def revoke_platform_admin_refresh_session(
    db: Session,
    raw_token: str,
) -> None:
    token_hash = hash_refresh_token(raw_token)

    session = db.scalar(
        select(PlatformAdminSession)
        .where(PlatformAdminSession.token_hash == token_hash)
        .with_for_update()
    )

    # Logging out with an invalid or already-rotated token
    # should still be safe and should not expose session details.
    if session is None:
        return

    db.execute(
        update(PlatformAdminSession)
        .where(
            PlatformAdminSession.family_id == session.family_id,
            PlatformAdminSession.revoked_at.is_(None),
        )
        .values(revoked_at=datetime.now(timezone.utc))
    )

    db.commit()