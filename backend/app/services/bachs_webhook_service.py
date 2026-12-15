
import hashlib
import hmac
import re
import time


def verify_bachs_signature(
    raw_body: bytes,
    signature: str | None,
    signing_secret: str | None,
) -> bool:
    """
    Verify Bachs X-Bachs-Signature-V2 webhook signatures.

    Bachs signs: timestamp + "." + exact raw request body.
    """

    if not signing_secret or not signature:
        return False

    fields = [part.strip() for part in signature.split(",")]

    timestamps = [
        part[2:]
        for part in fields
        if part.startswith("t=")
    ]

    signatures = [
        part[3:]
        for part in fields
        if part.startswith("v1=")
    ]

    # Require exactly one timestamp and at least one signature.
    if len(timestamps) != 1 or not signatures:
        return False

    timestamp = timestamps[0]

    # Reject malformed or excessively long timestamps.
    if not re.fullmatch(r"[0-9]{1,16}", timestamp):
        return False

    signed_at = int(timestamp)

    # Reject replayed or stale webhook deliveries.
    if abs(time.time() - signed_at) > 300:
        return False

    message = timestamp.encode("ascii") + b"." + raw_body

    expected = hmac.new(
        signing_secret.encode("utf-8"),
        message,
        hashlib.sha256,
    ).digest()

    # Accept any valid signature during secret rotation.
    for received in signatures:
        if not re.fullmatch(r"[a-fA-F0-9]{64}", received):
            continue

        if hmac.compare_digest(expected, bytes.fromhex(received)):
            return True

    return False
