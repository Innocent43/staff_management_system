
import logging

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.auth import TokenResponse
from app.schemas.platform_admin import PlatformAdminLoginRequest
from app.security.cookies import (
    clear_platform_admin_refresh_cookie,
    set_platform_admin_refresh_cookie,
)
from app.security.csrf import verify_request_origin
from app.security.platform_admin_dependencies import get_current_platform_admin
from app.security.rate_limit import rate_limit_by_ip
from app.services.platform_admin_auth_service import (
    login_platform_admin,
    revoke_platform_admin_refresh_session,
    rotate_platform_admin_refresh_token,
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/platform-admin/auth",
    tags=["Platform Admin Authentication"],
)


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit_by_ip("platform-admin-login", 5, 300))],
)
def platform_admin_login(
    payload: PlatformAdminLoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    admin, access_token, refresh_token = login_platform_admin(
        db=db,
        email=payload.email,
        password=payload.password,
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    )

    set_platform_admin_refresh_cookie(response, refresh_token)

    logger.info("Platform admin login endpoint completed: admin_id=%s", admin.id)

    return TokenResponse(access_token=access_token)


@router.post(
    "/refresh",
    response_model=TokenResponse,
    dependencies=[
        Depends(verify_request_origin),
        Depends(rate_limit_by_ip("platform-admin-refresh", 20, 300)),
    ],
)
def platform_admin_refresh(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    from app.core.config import settings

    refresh_token = request.cookies.get(
        settings.platform_admin_refresh_cookie_name
    )

    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh session not found",
        )

    access_token, new_refresh_token = rotate_platform_admin_refresh_token(
        db,
        refresh_token,
    )

    set_platform_admin_refresh_cookie(response, new_refresh_token)

    return TokenResponse(access_token=access_token)


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(verify_request_origin)],
)
def platform_admin_logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    from app.core.config import settings

    refresh_token = request.cookies.get(
        settings.platform_admin_refresh_cookie_name
    )

    if refresh_token:
        revoke_platform_admin_refresh_session(db, refresh_token)

    clear_platform_admin_refresh_cookie(response)


@router.get("/me")
def platform_admin_me(
    admin=Depends(get_current_platform_admin),
):
    return {"id": admin.id, "user_id": admin.user_id}
