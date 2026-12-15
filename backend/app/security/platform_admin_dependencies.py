
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.platform_admin import PlatformAdmin
from app.models.user import User
from app.security.tokens import decode_access_token


platform_admin_bearer = HTTPBearer(auto_error=False)


def _unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired platform admin token",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_platform_admin(
    credentials: HTTPAuthorizationCredentials = Depends(
        platform_admin_bearer
    ),
    db: Session = Depends(get_db),
) -> PlatformAdmin:

    if credentials is None:
        raise _unauthorized()

    payload = decode_access_token(credentials.credentials)

    if payload is None:
        raise _unauthorized()

    # Reject ordinary business access tokens.
    if payload.get("token_type") != "platform_admin":
        raise _unauthorized()

    try:
        user_id = int(payload.get("sub"))
        admin_id = int(payload.get("aid"))
    except (TypeError, ValueError):
        raise _unauthorized()

    admin = db.scalar(
        select(PlatformAdmin)
        .join(User, User.id == PlatformAdmin.user_id)
        .where(
            PlatformAdmin.id == admin_id,
            PlatformAdmin.user_id == user_id,
            PlatformAdmin.is_active.is_(True),
            User.is_active.is_(True),
        )
    )

    if admin is None:
        raise _unauthorized()

    return admin
