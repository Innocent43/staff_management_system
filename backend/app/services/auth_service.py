from fastapi import HTTPException,status
from sqlalchemy.orm import Session
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

import logging
from app.models.membership import Membership
from app.models.business import Business
from app.models.user import User
from app.models.enums import Role,MembershipStatus
from app.models.employee_profile import EmployeeProfile

from app.schemas.auth import RegisterRequest,LoginRequest,UpdateAccountDetailsRequest
from app.security.password import verify_password,hash_password

from app.services.subscriptions.lifecycle import create_initial_subscription

logger = logging.getLogger(__name__)




def register_business(db: Session, data: RegisterRequest) -> Membership:
    email = data.email.lower()

    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        )

    if data.phone and db.scalar(select(User).where(User.phone == data.phone)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Phone already registered",
        )

    business = Business(
        name=data.business_name,
        timezone=data.timezone,
        currency=data.currency.upper(),
    )

    user = User(
        full_name=data.full_name,
        email=email,
        phone=data.phone,
        password_hash=hash_password(data.password),
    )

    membership = Membership(
        business=business,
        user=user,
        role=Role.owner,
        status=MembershipStatus.active,
    )

    profile = EmployeeProfile(
        business=business,
        membership=membership,
    )

    db.add(membership)
    db.add(profile)

    try:
        # Generate the business ID without committing the transaction.
        db.flush()

        # Create the initial trial subscription for this business.
        create_initial_subscription(db, business.id)

        # Save the business, owner, profile and subscription together.
        db.commit()

    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email or phone number already registered",
        ) from exc

    except Exception:
        db.rollback()
        raise

    logger.info(
        "Business registered: business_id=%s user_id=%s",
        business.id,
        user.id,
    )

    return membership



def login(db: Session, data: LoginRequest)-> Membership:
    user = db.scalar(select(User).where(User.email == data.email.lower()))

    if (not user or not user.is_active or not user.password_hash or not verify_password(data.password, user.password_hash)):
        logger.warning("Failed login attempt")
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="incorrect email or password")

    query = (
    select(Membership)
    .join(Business, Membership.business_id == Business.id)
    .where(
        Membership.user_id == user.id,
        Membership.status == MembershipStatus.active,
        Business.is_suspended.is_(False),
    )
    )
    if data.business_id:
        query = query.where(Membership.business_id == data.business_id)
    memberships = db.scalars(query).all()
    if not memberships:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No active access to a business")
    if len(memberships) > 1:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="you belong to several businesses: send business_id")

    logger.info("Login: user_id=%s business_id=%s", user.id, memberships[0].business_id)

    return memberships[0]


def change_password(
    db: Session,
    user: User,
    current_password: str,
    new_password: str,
) -> None:
    if not user.password_hash or not verify_password(
        current_password,
        user.password_hash,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    user.password_hash = hash_password(new_password)

    # db.commit()


def update_account_details(
    db: Session,
    user: User,
    data: UpdateAccountDetailsRequest,
) -> User:
    changes = data.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No account details provided",
        )

    if "full_name" in changes:
        if changes["full_name"] is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Full name cannot be empty",
            )
        user.full_name = changes["full_name"]

    if "phone" in changes:
        new_phone = changes["phone"]

        if new_phone:
            existing_user = db.scalar(
                select(User).where(
                    User.phone == new_phone,
                    User.id != user.id,
                )
            )

            if existing_user:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Phone number already registered",
                )

        user.phone = new_phone

    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Phone number already registered",
        )

    return user