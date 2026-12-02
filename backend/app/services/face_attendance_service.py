
import json
import secrets

from redis.exceptions import RedisError

from app.core.redis import redis_client


ATTENDANCE_CHALLENGE_TTL_SECONDS = 45
ATTENDANCE_PROOF_TTL_SECONDS = 30

CHALLENGE_ACTIONS = {
    "turn_left",
    "turn_right",
    "open_mouth",
}


class FaceAttendanceError(Exception):
    """Base attendance face verification error."""


class FaceAttendanceInvalid(FaceAttendanceError):
    """Challenge or proof is invalid, expired, or already used."""


class FaceAttendanceUnavailable(FaceAttendanceError):
    """Redis attendance verification storage is unavailable."""


def _attendance_context(
    membership_id: int,
    workplace_id: int,
    event_type: str,
    request_id: str,
) -> dict:
    return {
        "membership_id": membership_id,
        "workplace_id": workplace_id,
        "event_type": event_type,
        "request_id": request_id,
    }


def create_attendance_challenge(
    membership_id: int,
    workplace_id: int,
    event_type: str,
    request_id: str,
) -> dict:
    challenge_id = secrets.token_urlsafe(32)
    expected_action = secrets.choice(tuple(CHALLENGE_ACTIONS))

    key = f"face:attendance:challenge:{membership_id}:{challenge_id}"

    value = {
        **_attendance_context(
            membership_id,
            workplace_id,
            event_type,
            request_id,
        ),
        "expected_action": expected_action,
    }

    try:
        stored = redis_client.set(
            key,
            json.dumps(value),
            ex=ATTENDANCE_CHALLENGE_TTL_SECONDS,
            nx=True,
        )
    except RedisError as exc:
        raise FaceAttendanceUnavailable(
            "Could not create attendance face challenge."
        ) from exc

    if not stored:
        raise FaceAttendanceUnavailable(
            "Could not create attendance face challenge."
        )

    return {
        "challenge_id": challenge_id,
        "expected_action": expected_action,
        "expires_in": ATTENDANCE_CHALLENGE_TTL_SECONDS,
    }


def consume_attendance_challenge(
    membership_id: int,
    workplace_id: int,
    event_type: str,
    request_id: str,
    challenge_id: str,
) -> str:
    key = f"face:attendance:challenge:{membership_id}:{challenge_id}"

    try:
        value = redis_client.getdel(key)
    except RedisError as exc:
        raise FaceAttendanceUnavailable(
            "Could not verify attendance face challenge."
        ) from exc

    if value is None:
        raise FaceAttendanceInvalid(
            "Challenge is invalid, expired, or already used."
        )

    try:
        challenge = json.loads(value)
    except (TypeError, ValueError) as exc:
        raise FaceAttendanceInvalid("Invalid attendance challenge.") from exc

    if not isinstance(challenge, dict):
        raise FaceAttendanceInvalid("Invalid attendance challenge.")

    expected_context = _attendance_context(
        membership_id,
        workplace_id,
        event_type,
        request_id,
    )

    if any(
        challenge.get(key) != expected
        for key, expected in expected_context.items()
    ):
        raise FaceAttendanceInvalid("Attendance challenge context mismatch.")

    expected_action = challenge.get("expected_action")

    if expected_action not in CHALLENGE_ACTIONS:
        raise FaceAttendanceInvalid("Invalid attendance challenge.")

    return expected_action


def create_attendance_proof(
    membership_id: int,
    workplace_id: int,
    event_type: str,
    request_id: str,
) -> str:
    proof_token = secrets.token_urlsafe(32)
    key = f"face:attendance:proof:{membership_id}:{proof_token}"

    value = _attendance_context(
        membership_id,
        workplace_id,
        event_type,
        request_id,
    )

    try:
        stored = redis_client.set(
            key,
            json.dumps(value),
            ex=ATTENDANCE_PROOF_TTL_SECONDS,
            nx=True,
        )
    except RedisError as exc:
        raise FaceAttendanceUnavailable(
            "Could not create attendance verification proof."
        ) from exc

    if not stored:
        raise FaceAttendanceUnavailable(
            "Could not create attendance verification proof."
        )

    return proof_token


def consume_attendance_proof(
    membership_id: int,
    workplace_id: int,
    event_type: str,
    request_id: str,
    proof_token: str,
) -> None:
    key = f"face:attendance:proof:{membership_id}:{proof_token}"

    try:
        value = redis_client.getdel(key)
    except RedisError as exc:
        raise FaceAttendanceUnavailable(
            "Could not verify attendance proof."
        ) from exc

    if value is None:
        raise FaceAttendanceInvalid(
            "Attendance proof is invalid, expired, or already used."
        )

    try:
        proof = json.loads(value)
    except (TypeError, ValueError) as exc:
        raise FaceAttendanceInvalid("Invalid attendance proof.") from exc

    if not isinstance(proof, dict):
        raise FaceAttendanceInvalid("Invalid attendance proof.")

    expected_context = _attendance_context(
        membership_id,
        workplace_id,
        event_type,
        request_id,
    )

    if any(
        proof.get(key) != expected
        for key, expected in expected_context.items()
    ):
        raise FaceAttendanceInvalid("Attendance proof context mismatch.")
