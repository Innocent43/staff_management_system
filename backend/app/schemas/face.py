from datetime import datetime

from pydantic import BaseModel, ConfigDict,Field
from app.models.enums import EventType


class FaceConsentOut(BaseModel):
    version: str
    text: str


class FaceEnrollmentRequest(BaseModel):
    consent_given: bool


class FaceEnrollmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: str
    consented_at: datetime
    consent_version: str
    revoked_at: datetime | None


class FaceChallengeOut(BaseModel):
    require_face_verification: bool = False
    require_location_verification: bool = False
    challenge_id: str | None = None
    expected_action: str | None = None
    expires_in: int | None = None


class FaceAttendanceChallengeRequest(BaseModel):
    qr_token: str = Field(min_length=1, max_length=2048)
    event_type: EventType
    request_id: str = Field(min_length=8, max_length=64)


class FaceAttendanceProofOut(BaseModel):
    verification_token: str
    expires_in: int