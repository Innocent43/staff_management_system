
import json
import secrets

from redis.exceptions import RedisError

from app.core.redis import redis_client


CHALLENGE_TTL_SECONDS = 45

CHALLENGE_ACTIONS = (
    "turn_left",
    "turn_right",
    "open_mouth",
)

class FaceChallengeError(Exception):
    """Base challenge error."""


class FaceChallengeInvalid(FaceChallengeError):
    """Challenge is expired, invalid, or already used."""


class FaceChallengeUnavailable(FaceChallengeError):
    """Redis challenge storage is unavailable."""

def create_face_challenge(membership_id: int) -> dict:
    challenge_id = secrets.token_urlsafe(32)
    expected_action = secrets.choice(CHALLENGE_ACTIONS)

    key = f"face:challenge:{membership_id}:{challenge_id}"
    value = json.dumps({
        "membership_id": membership_id,
        "expected_action": expected_action,
    })

    try:
        stored = redis_client.set(
            key,
            value,
            ex=CHALLENGE_TTL_SECONDS,
            nx=True,
        )
    except RedisError as exc:
        raise FaceChallengeUnavailable(
            "Could not create face verification challenge."
        ) from exc

    if not stored:
        raise FaceChallengeUnavailable("Could not create face verification challenge.")

    return {
        "challenge_id": challenge_id,
        "expected_action": expected_action,
        "expires_in": CHALLENGE_TTL_SECONDS,
    }


def consume_face_challenge(
    membership_id: int,
    challenge_id: str,
) -> str:
    key = f"face:challenge:{membership_id}:{challenge_id}"

    try:
        value = redis_client.getdel(key)
    except RedisError as exc:
        raise FaceChallengeUnavailable(
            "Could not verify face challenge."
        ) from exc

    if value is None:
        raise FaceChallengeInvalid(
            "Challenge is invalid, expired, or already used."
        )

    try:
        challenge = json.loads(value)
    except (TypeError, ValueError) as exc:
        raise FaceChallengeInvalid("Invalid face challenge.") from exc

    if not isinstance(challenge, dict):
        raise FaceChallengeInvalid("Invalid face challenge.")

    if challenge.get("membership_id") != membership_id:
        raise FaceChallengeInvalid("Invalid face challenge.")

    expected_action = challenge.get("expected_action")

    if expected_action not in CHALLENGE_ACTIONS:
        raise FaceChallengeInvalid("Invalid face challenge.")

    return expected_action
