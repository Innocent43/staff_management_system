from datetime import datetime, timedelta, timezone
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session,selectinload

from app.core.config import settings
from app.models.refresh_session import RefreshSession
from app.models.user import User
from app.models.membership import Membership
from app.models.enums import MembershipStatus
from app.security.tokens import (
    generate_refresh_token,
    hash_refresh_token,
    create_access_token,
)

from uuid import UUID




def create_refresh_session(
    db: Session,
    user_id: int,
    membership_id: int,ip_address: str | None = None,    user_agent: str | None = None,
) -> str:
    raw_token, token_hash = generate_refresh_token()

    expires_at = datetime.now(timezone.utc) + timedelta(
        days=settings.refresh_token_expire_days
    )

    refresh_session = RefreshSession(
        user_id=user_id,
        membership_id=membership_id,
        token_hash=token_hash,
        family_id=uuid4(),
        expires_at=expires_at,
        last_used_at=datetime.now(timezone.utc),
        login_at=datetime.now(timezone.utc),
        ip_address=ip_address,
        user_agent=user_agent,

    )

    db.add(refresh_session)
    db.commit()

    return raw_token



def rotate_refresh_token(
    db: Session,
    raw_token: str,
) -> tuple[str, str]:

    now = datetime.now(timezone.utc)
    token_hash = hash_refresh_token(raw_token)

    # Lock the token record so simultaneous refresh requests
    # cannot both successfully rotate the same token.
    session = db.scalar(
        select(RefreshSession)
        .where(RefreshSession.token_hash == token_hash)
        .with_for_update()
    )

    if session is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    # An already-used token indicates possible token theft.
    # Revoke every token belonging to this login session.
    if session.used_at is not None:
        db.execute(
            update(RefreshSession)
            .where(RefreshSession.family_id == session.family_id)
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

    # Confirm that the account still exists and is active.
    user = db.scalar(
        select(User)
        .where(User.id == session.user_id)
        .with_for_update()
    )

    # Confirm that the selected business membership is still active.
    membership = db.scalar(
    select(Membership)
    .options(selectinload(Membership.business))
    .where(
        Membership.id == session.membership_id,
        Membership.user_id == session.user_id,
        Membership.status == MembershipStatus.active,
    )
    .with_for_update()
    )

    if (
    user is None
    or not user.is_active
    or membership is None
    or membership.business.is_suspended
    ):
        db.execute(
            update(RefreshSession)
            .where(RefreshSession.family_id == session.family_id)
            .values(revoked_at=now)
            .execution_options(synchronize_session=False)
        )
        db.commit()

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account or business access is no longer active",
        )

    # Generate the replacement refresh token.
    new_raw_token, new_token_hash = generate_refresh_token()

    replacement = RefreshSession(
        user_id=session.user_id,
        membership_id=session.membership_id,
        token_hash=new_token_hash,
        family_id=session.family_id,
        expires_at=session.expires_at,
        last_used_at=now,
        login_at=session.login_at,
        ip_address=session.ip_address,
        user_agent=session.user_agent,
    )

    db.add(replacement)
    db.flush()

    # Mark the old token as used and link its replacement.
    session.used_at = now
    session.replaced_by_id = replacement.id

    db.commit()

    # Return the new access token and raw refresh token.
    access_token = create_access_token(
        user.id,
        membership.id,
    )

    return access_token, new_raw_token



def revoke_refresh_session(
    db: Session,
    raw_token: str,
) -> None:
    token_hash = hash_refresh_token(raw_token)

    session = db.scalar(select(RefreshSession).where(RefreshSession.token_hash == token_hash).with_for_update())

    if session is None:
        return

    now = datetime.now(timezone.utc)

    db.execute(
        update(RefreshSession)
        .where(
            RefreshSession.family_id == session.family_id,
            RefreshSession.revoked_at.is_(None),
        )
        .values(revoked_at=now)
        .execution_options(synchronize_session=False)
    )

    db.commit()



def revoke_all_refresh_sessions(
    db: Session,
    user_id: int,
) -> None:
    now = datetime.now(timezone.utc)

    # Lock all existing sessions for this user.
    sessions = db.scalars(
        select(RefreshSession)
        .where(RefreshSession.user_id == user_id)
        .with_for_update()
    ).all()

    # Collect every login-session family belonging to this user.
    family_ids = {session.family_id for session in sessions}

    if not family_ids:
        db.commit()
        return

    # Revoke every token in those families, including replacements.
    db.execute(
        update(RefreshSession)
        .where(
            RefreshSession.family_id.in_(family_ids),
            RefreshSession.revoked_at.is_(None),
        )
        .values(revoked_at=now)
        .execution_options(synchronize_session=False)
    )

    db.commit()


def list_active_sessions(
    db: Session,
    user_id: int,
    current_refresh_token: str | None = None,
) -> list[dict]:
    now = datetime.now(timezone.utc)

    # Find the current refresh-token record for each active login session.
    sessions = db.scalars(
        select(RefreshSession)
        .where(
            RefreshSession.user_id == user_id,
            RefreshSession.revoked_at.is_(None),
            RefreshSession.used_at.is_(None),
            RefreshSession.expires_at > now,
        )
        .order_by(RefreshSession.created_at.desc())
    ).all()

    # Identify which session belongs to the browser making this request.
    current_family_id = None

    if current_refresh_token:
        current_session = db.scalar(
            select(RefreshSession).where(
                RefreshSession.user_id == user_id,
                RefreshSession.token_hash == hash_refresh_token(
                    current_refresh_token
                ),
                RefreshSession.revoked_at.is_(None),
                RefreshSession.used_at.is_(None),
                RefreshSession.expires_at > now,
            )
        )

        if current_session:
            current_family_id = current_session.family_id

    return [
        {
            "family_id": str(session.family_id),
            "ip_address": session.ip_address,
            "user_agent": session.user_agent,
            "created_at": session.created_at,
            "last_used_at": session.last_used_at,
            "expires_at": session.expires_at,
            "is_current": session.family_id == current_family_id,
        }
        for session in sessions
    ]



def revoke_refresh_session_by_family(
    db: Session,
    user_id: int,
    family_id: UUID,
) -> bool:
    now = datetime.now(timezone.utc)

    # Confirm that this login session belongs to the authenticated user.
    sessions = db.scalars(
        select(RefreshSession)
        .where(
            RefreshSession.user_id == user_id,
            RefreshSession.family_id == family_id,
        )
        .with_for_update()
    ).all()

    # Do not allow users to revoke another user's session.
    if not sessions:
        return False

    # Revoke every refresh token belonging to this login session,
    # including older tokens created during rotation.
    db.execute(
        update(RefreshSession)
        .where(
            RefreshSession.user_id == user_id,
            RefreshSession.family_id == family_id,
            RefreshSession.revoked_at.is_(None),
        )
        .values(revoked_at=now)
        .execution_options(synchronize_session=False)
    )

    db.commit()
    return True