
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.employee_face_profile import EmployeeFaceProfile
from app.models.enums import (
    FaceEnrollmentStatus,
    MembershipStatus,
    Role,
)

from app.core.face_consent import FACE_CONSENT_TEXT,FACE_CONSENT_VERSION
from app.models.membership import Membership
from app.services.audit_service import audit
from app.services.face_encryption_service import encrypt_face_template

from app.models.workplace_qr import WorkplaceQR
from app.services.subscriptions.access import require_feature



def ensure_face_verification_enabled(
    db: Session,
    membership: Membership,
) -> None:
    require_feature(db, membership.business_id, "face_verification")
    workplace_id = db.scalar(
        select(WorkplaceQR.id)
        .where(
            WorkplaceQR.business_id == membership.business_id,
            WorkplaceQR.active.is_(True),
            WorkplaceQR.require_face_verification.is_(True),
        )
        .limit(1)
    )

    if workplace_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Face verification is not enabled at any active workplace.",
        )

def submit_face_enrollment(
    db: Session,
    actor: Membership,
    template: bytes,
    consent_given: bool,
) -> EmployeeFaceProfile:
    if actor.role != Role.employee:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only employees can submit face enrollment.",
        )

    require_feature(db, actor.business_id, "face_verification")

    if consent_given is not True:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Explicit consent is required for face enrollment.",
        )

    if not template or len(template) > 65536:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid face template.",
        )

    locked_membership = db.scalar(
    select(Membership)
    .where(
        Membership.id == actor.id,
        Membership.status == MembershipStatus.active,
    )
    .with_for_update()
)

    if locked_membership is None:
        raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Your employee membership is no longer active.",
    )

    profile = db.scalar(
        select(EmployeeFaceProfile)
        .where(EmployeeFaceProfile.membership_id == actor.id)
        .with_for_update()
    )

    if profile and profile.status != FaceEnrollmentStatus.revoked:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An enrollment already exists.",
        )

    encrypted_template, key_version = encrypt_face_template(
        template,
        actor.id,
    )

    now = datetime.now(timezone.utc)

    if profile is None:
        profile = EmployeeFaceProfile(
            membership_id=actor.id,
            encrypted_template=encrypted_template,
            encryption_key_version=key_version,
            status=FaceEnrollmentStatus.active,
            consented_at=now,
            consent_version=FACE_CONSENT_VERSION,
            consent_text=FACE_CONSENT_TEXT,
        )
        db.add(profile)
    else:
        profile.encrypted_template = encrypted_template
        profile.encryption_key_version = key_version
        profile.status = FaceEnrollmentStatus.active
        profile.consented_at = now
        profile.consent_version = FACE_CONSENT_VERSION
        profile.consent_text = FACE_CONSENT_TEXT
        profile.revoked_at = None

    db.flush()

    audit(
        db,
        actor,
        "face.enrollment_activated",
        entity_id=profile.id,
        details={"consent_version": FACE_CONSENT_VERSION},
    )

    db.commit()
    db.refresh(profile)

    return profile


def revoke_face_enrollment(
    db: Session,
    actor: Membership,
) -> None:
    if actor.role != Role.employee:
        raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Only employees can withdraw face enrollment.",
    )
    profile = db.scalar(
        select(EmployeeFaceProfile)
        .where(EmployeeFaceProfile.membership_id == actor.id)
        .with_for_update()
    )

    if profile is None or profile.status == FaceEnrollmentStatus.revoked:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active face enrollment not found.",
        )

    profile.encrypted_template = b""
    profile.status = FaceEnrollmentStatus.revoked
    profile.revoked_at = datetime.now(timezone.utc)

    audit(
        db,
        actor,
        "face.enrollment_revoked",
        entity_id=profile.id,
    )

    db.commit()














