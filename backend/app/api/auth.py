from fastapi import APIRouter,Depends,status,Response,Request,HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.auth import LoginRequest,RegisterRequest,TokenResponse,MeResponse,AcceptInvitedRequest,InviteInfoResponse,ActiveSessionResponse,ForgotPasswordRequest,ResetPasswordRequest,ChangePasswordRequest,RequestEmailChange,VerifyEmailChange,UpdateAccountDetailsRequest

from app.security.csrf import verify_request_origin
from app.security.tokens import create_access_token
from app.security.dependencies import get_current_membership
from app.security.rate_limit import check_rate_limit,rate_limit_by_ip

from app.services import auth_service,invite_service,email_change_service
from app.services.user_service import user_to_response
from app.security.cookies import set_refresh_cookie,clear_refresh_cookie
from app.services.refresh_session_service import (create_refresh_session,rotate_refresh_token,revoke_refresh_session,revoke_all_refresh_sessions,list_active_sessions,revoke_refresh_session_by_family)
from app.core.config import settings
from uuid import UUID

from app.services import password_reset_service


router = APIRouter(prefix="/auth", tags=["Auth"])


def get_session_metadata(request: Request) -> dict:
    return {
        "ip_address": request.client.host if request.client else None,
        "user_agent": request.headers.get("user-agent"),
    }


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit_by_ip("register",10,3600))])
def register(data: RegisterRequest,request: Request,
response: Response, db: Session = Depends(get_db)):
    membership= auth_service.register_business(db,data)
    token = create_access_token(membership.user_id, membership.id)
    refresh_token = create_refresh_session(db,membership.user_id,membership.id,**get_session_metadata(request))
    set_refresh_cookie(response,refresh_token)
    return {"access_token": token}


@router.post("/login",response_model=TokenResponse, dependencies=[Depends(rate_limit_by_ip("login",20, 60))])
def login(data: LoginRequest,request: Request,
response: Response, db: Session=Depends(get_db)):
    check_rate_limit(f"Login-email:{data.email.lower()}",5,300)
    membership = auth_service.login(db,data)
    token = create_access_token(membership.user_id,membership.id,)
    refresh_token = create_refresh_session(db,membership.user_id,membership.id,**get_session_metadata(request))
    set_refresh_cookie(response,refresh_token)
    return {"access_token": token}


@router.post("/refresh", response_model=TokenResponse, dependencies=[Depends(rate_limit_by_ip("refresh", 150, 60)),Depends(verify_request_origin),],)
def refresh(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    refresh_token = request.cookies.get(settings.refresh_cookie_name)

    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token missing",
        )

    access_token, new_refresh_token = rotate_refresh_token(
        db,
        refresh_token,
    )

    set_refresh_cookie(response, new_refresh_token)

    return {"access_token": access_token}


@router.post("/logout",
    dependencies=[Depends(rate_limit_by_ip("logout", 60, 60)),Depends(verify_request_origin),],)
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    refresh_token = request.cookies.get(settings.refresh_cookie_name)

    if refresh_token:
        revoke_refresh_session(db, refresh_token)

    clear_refresh_cookie(response)

    return {"message": "Logged out successfully"}


@router.post("/logout-all",dependencies=[Depends(rate_limit_by_ip("logout-all", 5, 300)),Depends(verify_request_origin),],)
def logout_all(
    response: Response,
    membership=Depends(get_current_membership),
    db: Session = Depends(get_db),
):
    # Revoke every refresh session belonging to this user,
    # across all devices and business memberships.
    revoke_all_refresh_sessions(db, membership.user_id)

    # Clear the refresh cookie on the current browser.
    clear_refresh_cookie(response)

    return {"message": "Logged out from all devices successfully"}


@router.get("/me", response_model=MeResponse)
def get_me(membership=Depends(get_current_membership)):
    return {
        "user": user_to_response(membership.user),
        "business": membership.business,
        "role": membership.role
    }


@router.post("/accept-invite", response_model=TokenResponse, dependencies=[Depends(rate_limit_by_ip("accept-invite", 20,60))])
def accept_invite(data: AcceptInvitedRequest,request: Request,
response: Response,db: Session=Depends(get_db)):
    membership = invite_service.accept_invite(db,data)
    token = create_access_token(membership.user_id,membership.id)
    refresh_token = create_refresh_session(db,membership.user_id,membership.id,**get_session_metadata(request))
    set_refresh_cookie(response,refresh_token)
    return {"access_token": token}



@router.get("/invite-info",response_model=InviteInfoResponse, dependencies=[Depends(rate_limit_by_ip("invite-info",30,60))],)
def invite_info(token: str,db: Session=Depends(get_db)):
    membership = invite_service.get_invite_info(db,token)
    return {
        "business_name": membership.business.name,
        "full_name": membership.user.full_name,
        "email": membership.user.email,
        "role": membership.role,
        "needs_password": membership.user.password_hash is None,
    }



@router.get("/sessions", response_model=list[ActiveSessionResponse])
def get_sessions(
    request: Request,
    membership=Depends(get_current_membership),
    db: Session = Depends(get_db),
):
    refresh_token = request.cookies.get(settings.refresh_cookie_name)

    return list_active_sessions(
        db,
        membership.user_id,
        refresh_token,
    )


@router.delete("/sessions/{family_id}", dependencies=[Depends(rate_limit_by_ip("revoke-session", 10, 60))],)
def revoke_session(
    family_id: UUID,
    request: Request,
    response: Response,
    membership=Depends(get_current_membership),
    db: Session = Depends(get_db),
):
    # Identify whether this is the browser's current session.
    sessions = list_active_sessions(
        db,
        membership.user_id,
        request.cookies.get(settings.refresh_cookie_name),
    )

    is_current = any(
        session["family_id"] == family_id and session["is_current"]
        for session in sessions
    )

    revoked = revoke_refresh_session_by_family(
        db,
        membership.user_id,
        family_id,
    )

    if not revoked:
        raise HTTPException(status_code=404, detail="Session not found")

    if is_current:
        clear_refresh_cookie(response)

    return {"message": "Session revoked successfully"}


@router.post(
    "/forgot-password",
    dependencies=[Depends(rate_limit_by_ip("forgot-password", 5, 300))],
)
def forgot_password(
    data: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    password_reset_service.request_password_reset(
        db,
        data.email,
    )

    return {
        "message": "If an account exists with that email, a reset link will be sent."
    }


@router.post(
    "/reset-password",
    dependencies=[Depends(rate_limit_by_ip("reset-password", 5, 300))],
)
def reset_password(
    data: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    password_reset_service.reset_password(
        db,
        data.token,
        data.new_password,
    )

    return {"message": "Password reset successfully"}


@router.post("/change-password",dependencies=[Depends(rate_limit_by_ip("change-password", 5, 300))],)
def change_password(
    data: ChangePasswordRequest,
    membership=Depends(get_current_membership),
    db: Session = Depends(get_db),
):
    auth_service.change_password(
        db,
        membership.user,
        data.current_password,
        data.new_password,
    )

    revoke_all_refresh_sessions(db, membership.user_id)

    return {"message": "Password changed successfully. Please log in again."}


@router.post("/request-email-change",dependencies=[Depends(rate_limit_by_ip("request-email-change", 5, 300))],)
def request_email_change(
    data: RequestEmailChange,
    membership=Depends(get_current_membership),
    db: Session = Depends(get_db),
):
    email_change_service.request_email_change(
        db,
        membership.user,
        data.new_email,
    )

    return {"message": "Verification email sent if the request was accepted."}

@router.post("/verify-email-change",dependencies=[Depends(rate_limit_by_ip("verify-email-change", 10, 300))],)
def verify_email_change(
    data: VerifyEmailChange,
    db: Session = Depends(get_db),
):
    email_change_service.verify_email_change(
        db,
        data.token,
    )

    return {"message": "Email address changed successfully. Please log in again."}


@router.patch("/account-details")
def update_account_details(
    data: UpdateAccountDetailsRequest,
    membership=Depends(get_current_membership),
    db: Session = Depends(get_db),
):
    user = auth_service.update_account_details(
        db,
        membership.user,
        data,
    )

    return user_to_response(user)