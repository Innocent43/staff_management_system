
from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

from sqlalchemy import select

import logging

from app.models.enums import Role,FaceEnrollmentStatus,EventType
from app.core.face_consent import FACE_CONSENT_TEXT, FACE_CONSENT_VERSION
from app.db.session import get_db
from app.models.membership import Membership
from app.schemas.face import (FaceConsentOut, FaceEnrollmentOut,FaceChallengeOut,FaceAttendanceChallengeRequest,FaceAttendanceProofOut,)
from app.security.dependencies import get_current_membership
from app.security.rate_limit import check_rate_limit_strict

from app.models.employee_face_profile import EmployeeFaceProfile
from app.services.face_challenge_service import (
    FaceChallengeError,create_face_challenge,FaceChallengeInvalid,FaceChallengeUnavailable,consume_face_challenge
)
from app.services.face_enrollment_service import (
    revoke_face_enrollment,
    submit_face_enrollment,ensure_face_verification_enabled
)
# from app.services.face_inference_service import (
#     FaceInferenceError,
#     generate_enrollment_template,
#     verify_attendance_face,
# )

from app.services.local_face_inference import (
    FaceInferenceError,
    generate_enrollment_template,
    verify_attendance_face
)

from app.services.face_encryption_service import decrypt_face_template,FaceEncryptionError

from app.services.face_attendance_service import (
    FaceAttendanceInvalid,
    FaceAttendanceUnavailable,
    create_attendance_challenge,
    consume_attendance_challenge,create_attendance_proof,ATTENDANCE_PROOF_TTL_SECONDS
)

from app.services.attendance_service import check_qr_token

router = APIRouter(prefix="/face", tags=["Face Verification"])


logger = logging.getLogger(__name__)

@router.get("/consent", response_model=FaceConsentOut)
def get_face_consent():
    return FaceConsentOut(
        version=FACE_CONSENT_VERSION,
        text=FACE_CONSENT_TEXT,
    )


@router.post(
    "/attendance/challenge",
    response_model=FaceChallengeOut,
)
def request_attendance_challenge(
    data: FaceAttendanceChallengeRequest,
    membership: Membership = Depends(get_current_membership),
    db: Session = Depends(get_db),
):
    if membership.role != Role.employee:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only employees can request attendance face verification.",
        )

    check_rate_limit_strict(
        f"face-attendance-challenge:{membership.id}",
        10,
        3600,
    )

    workplace = check_qr_token(db, membership, data.qr_token)

    if not workplace.require_face_verification:
        return FaceChallengeOut(require_face_verification=False,require_location_verification=workplace.require_location_verification,)
        # raise HTTPException(
        #     status_code=status.HTTP_400_BAD_REQUEST,
        #     detail="Face verification is not required at this workplace.",
        # )

    try:
        challenge = create_attendance_challenge(
            membership_id=membership.id,
            workplace_id=workplace.id,
            event_type=data.event_type.value,
            request_id=data.request_id,
        )
        return FaceChallengeOut(require_face_verification=True,require_location_verification=workplace.require_location_verification,**challenge,)

    except FaceAttendanceUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Face verification is temporarily unavailable.",
        ) from exc




@router.post(
    "/attendance/verify",
    response_model=FaceAttendanceProofOut,
)
def verify_attendance(
    qr_token: str = Form(..., min_length=1, max_length=2048),
    event_type: EventType = Form(...),
    request_id: str = Form(..., min_length=8, max_length=64),
    challenge_id: str = Form(..., min_length=1, max_length=128),
    frames: list[UploadFile] = File(...),
    membership: Membership = Depends(get_current_membership),
    db: Session = Depends(get_db),
):
    if membership.role != Role.employee:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only employees can verify attendance.",
        )

    check_rate_limit_strict(
        f"face-attendance-verify:{membership.id}",
        10,
        3600,
    )

    workplace = check_qr_token(db, membership, qr_token)

    if not workplace.require_face_verification:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Face verification is not required at this workplace.",
        )

    profile = db.scalar(
        select(EmployeeFaceProfile).where(
            EmployeeFaceProfile.membership_id == membership.id,
            EmployeeFaceProfile.status == FaceEnrollmentStatus.active,
        )
    )

    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You must complete face enrollment before clocking.",
        )

    if not 4 <= len(frames) <= 8:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Submit between 4 and 8 face frames.",
        )

    allowed_types = {"image/jpeg", "image/png", "image/webp"}
    frame_data = []
    total_size = 0

    for frame in frames:
        if frame.content_type not in allowed_types:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Only JPEG, PNG and WebP images are supported.",
            )

        capture = frame.file.read(5 * 1024 * 1024 + 1)

        if not capture:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="A face frame cannot be empty.",
            )

        total_size += len(capture)

        if total_size > 5 * 1024 * 1024:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="Combined face frames must not exceed 5 MB.",
            )

        frame_data.append((capture, frame.content_type))

    try:
        expected_action = consume_attendance_challenge(
            membership_id=membership.id,
            workplace_id=workplace.id,
            event_type=event_type.value,
            request_id=request_id,
            challenge_id=challenge_id,
        )

    except FaceAttendanceInvalid as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Challenge is invalid, expired, or already used.",
        ) from exc

    except FaceAttendanceUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Face verification is temporarily unavailable.",
        ) from exc

    try:
        template = decrypt_face_template(
            encrypted_template=profile.encrypted_template,
            membership_id=membership.id,
            key_version=profile.encryption_key_version,
        )

        matched = verify_attendance_face(
            frames=frame_data,
            enrolled_template=template,
            challenge_id=challenge_id,
            expected_action=expected_action,
        )

    except FaceEncryptionError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Face verification is temporarily unavailable.",
        ) from exc

    except FaceInferenceError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Face processing failed. Please try again later.",
        ) from exc

    if not matched:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Face verification failed. Please try again.",
        )

    try:
        proof_token = create_attendance_proof(
            membership_id=membership.id,
            workplace_id=workplace.id,
            event_type=event_type.value,
            request_id=request_id,
        )

    except FaceAttendanceUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Face verification is temporarily unavailable.",
        ) from exc

    return FaceAttendanceProofOut(
        verification_token=proof_token,
        expires_in=ATTENDANCE_PROOF_TTL_SECONDS,
    )




@router.get(
    "/enrollment/me",
    response_model=FaceEnrollmentOut | None,
)
def get_my_face_enrollment(
    membership: Membership = Depends(get_current_membership),
    db: Session = Depends(get_db),
):
    if membership.role != Role.employee:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only employees can view face enrollment status.",
        )

    return db.scalar(
        select(EmployeeFaceProfile).where(
            EmployeeFaceProfile.membership_id == membership.id,
        )
    )


@router.post(
    "/enrollment/challenge",
    response_model=FaceChallengeOut,
)
def request_enrollment_challenge(
    membership: Membership = Depends(get_current_membership),db: Session = Depends(get_db),
):
    if membership.role != Role.employee:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only employees can request enrollment challenges.",
        )

    ensure_face_verification_enabled(db, membership)

    check_rate_limit_strict(
        f"face-challenge:{membership.id}",
        10,
        3600,
    )

    try:
        return create_face_challenge(membership.id)

    except FaceChallengeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Face verification is temporarily unavailable.",
        ) from exc


@router.post(
    "/enrollment",
    response_model=FaceEnrollmentOut,
    status_code=status.HTTP_201_CREATED,
)
def enroll_face(
    consent_given: bool = Form(...),
    challenge_id: str = Form(...),
    frames: list[UploadFile] = File(...),
    membership: Membership = Depends(get_current_membership),
    db: Session = Depends(get_db),
):
    check_rate_limit_strict(
        f"face-enrollment:{membership.id}",
        5,
        3600,
    )

    if membership.role != Role.employee:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only employees can submit face enrollment.",
        )

    ensure_face_verification_enabled(db, membership)

    if consent_given is not True:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Explicit consent is required.",
        )

    if not 4 <= len(frames) <= 8:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Submit between 4 and 8 face frames.",
        )

    allowed_types = {"image/jpeg", "image/png", "image/webp"}
    frame_data = []
    total_size = 0

    for frame in frames:
        if frame.content_type not in allowed_types:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Only JPEG, PNG and WebP images are supported.",
            )

        capture = frame.file.read(5 * 1024 * 1024 + 1)

        if not capture:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="A face frame cannot be empty.",
            )

        total_size += len(capture)

        if total_size > 5 * 1024 * 1024:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="Combined face frames must not exceed 5 MB.",
            )

        frame_data.append((capture, frame.content_type))

    try:
        expected_action = consume_face_challenge(
            membership.id,
            challenge_id,
        )

    except FaceChallengeInvalid as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Challenge is invalid, expired, or already used.",
        ) from exc

    except FaceChallengeUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Face verification is temporarily unavailable.",
        ) from exc

    try:
        template = generate_enrollment_template(
            frames=frame_data,
            challenge_id=challenge_id,
            expected_action=expected_action,
        )

        profile = submit_face_enrollment(
            db=db,
            actor=membership,
            template=template,
            consent_given=consent_given,
        )

    except FaceInferenceError as exc:
        logger.exception("Face enrollment inference failed")

        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Face processing failed. Please try again later.",
        ) from exc

    return profile


@router.delete(
    "/enrollment/me",
    status_code=status.HTTP_204_NO_CONTENT,
)
def withdraw_face_enrollment(
    membership: Membership = Depends(get_current_membership),
    db: Session = Depends(get_db),
):
    revoke_face_enrollment(
        db=db,
        actor=membership,
    )
