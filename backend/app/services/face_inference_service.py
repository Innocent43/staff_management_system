
import base64
import binascii

import httpx

from app.core.config import settings


class FaceInferenceError(Exception):
    """Raised when the face-processing service fails or returns invalid data."""


def generate_enrollment_template(
    frames: list[tuple[bytes, str]],
    challenge_id: str,
    expected_action: str,
) -> bytes:
    if not settings.face_inference_url or not settings.face_inference_api_key:
        raise FaceInferenceError("Face-processing service is not configured.")

    if not challenge_id or expected_action not in {
        "turn_left",
        "turn_right",
        "open_mouth",
    }:
        raise FaceInferenceError("Invalid liveness challenge.")

    if not 3 <= len(frames) <= 8:
        raise FaceInferenceError("Invalid number of face frames.")

    allowed_types = {"image/jpeg", "image/png", "image/webp"}
    total_size = 0
    files = []

    for index, (capture, content_type) in enumerate(frames):
        if not capture or content_type not in allowed_types:
            raise FaceInferenceError("Invalid face frame.")

        total_size += len(capture)

        if total_size > 5 * 1024 * 1024:
            raise FaceInferenceError("Face frames exceed the 5 MB limit.")

        files.append(
            ("frames", (f"frame_{index}.jpg", capture, content_type))
        )

    url = f"{settings.face_inference_url.rstrip('/')}/v1/face/enroll"

    headers = {
        "Authorization": f"Bearer {settings.face_inference_api_key}",
    }

    try:
        response = httpx.post(
            url,
            headers=headers,
            data={
                "challenge_id": challenge_id,
                "expected_action": expected_action,
            },
            files=files,
            timeout=settings.face_inference_timeout_seconds,
        )
        response.raise_for_status()

    except httpx.HTTPError as exc:
        raise FaceInferenceError(
            "Could not communicate with the face-processing service."
        ) from exc

    try:
        result = response.json()
    except ValueError as exc:
        raise FaceInferenceError(
            "Face-processing service returned an invalid response."
        ) from exc

    if not isinstance(result, dict):
        raise FaceInferenceError("Invalid face-processing response.")

    if result.get("challenge_id") != challenge_id:
        raise FaceInferenceError("Challenge verification failed.")

    if result.get("quality_passed") is not True:
        raise FaceInferenceError("Face quality check failed.")

    if result.get("liveness_passed") is not True:
        raise FaceInferenceError("Liveness verification failed.")

    encoded_template = result.get("template")

    if not isinstance(encoded_template, str) or len(encoded_template) > 87384:
        raise FaceInferenceError("Invalid face template returned.")

    try:
        template = base64.b64decode(encoded_template, validate=True)
    except (ValueError, binascii.Error) as exc:
        raise FaceInferenceError(
            "Face-processing service returned an invalid template."
        ) from exc

    if not template or len(template) > 65536:
        raise FaceInferenceError("Face template has an invalid size.")

    return template





def verify_attendance_face(
    frames: list[tuple[bytes, str]],
    enrolled_template: bytes,
    challenge_id: str,
    expected_action: str,
) -> bool:
    if not settings.face_inference_url or not settings.face_inference_api_key:
        raise FaceInferenceError("Face-processing service is not configured.")

    if not enrolled_template or len(enrolled_template) > 65536:
        raise FaceInferenceError("Invalid enrolled face template.")

    if not challenge_id or expected_action not in {
        "turn_left",
        "turn_right",
        "open_mouth",
    }:
        raise FaceInferenceError("Invalid liveness challenge.")

    if not 3 <= len(frames) <= 8:
        raise FaceInferenceError("Invalid number of face frames.")

    allowed_types = {"image/jpeg", "image/png", "image/webp"}
    total_size = 0
    files = []

    for index, (capture, content_type) in enumerate(frames):
        if not capture or content_type not in allowed_types:
            raise FaceInferenceError("Invalid face frame.")

        total_size += len(capture)

        if total_size > 5 * 1024 * 1024:
            raise FaceInferenceError("Face frames exceed the 5 MB limit.")

        files.append(
            ("frames", (f"frame_{index}.jpg", capture, content_type))
        )

    url = f"{settings.face_inference_url.rstrip('/')}/v1/face/verify"

    headers = {
        "Authorization": f"Bearer {settings.face_inference_api_key}",
    }

    try:
        response = httpx.post(
            url,
            headers=headers,
            data={
                "challenge_id": challenge_id,
                "expected_action": expected_action,
                "enrolled_template": base64.b64encode(
                    enrolled_template
                ).decode("ascii"),
            },
            files=files,
            timeout=settings.face_inference_timeout_seconds,
        )
        response.raise_for_status()

    except httpx.HTTPError as exc:
        raise FaceInferenceError(
            "Could not communicate with the face-processing service."
        ) from exc

    try:
        result = response.json()
    except ValueError as exc:
        raise FaceInferenceError(
            "Face-processing service returned an invalid response."
        ) from exc

    if not isinstance(result, dict):
        raise FaceInferenceError("Invalid face-processing response.")

    if result.get("challenge_id") != challenge_id:
        raise FaceInferenceError("Challenge verification failed.")

    return (
        result.get("quality_passed") is True
        and result.get("liveness_passed") is True
        and result.get("match_passed") is True
    )
