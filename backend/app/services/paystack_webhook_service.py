
import hashlib
import hmac
import time


def verify_paystack_signature(
    raw_body: bytes,
    signature: str | None,
    signing_secret: str | None,
    secret_key: str | None,
) -> bool:
    """Verify current timestamped or legacy Paystack webhook signatures."""

    if not signature:
        return False

    # Current timestamped signature format.
    if signature.startswith("t="):
        if not signing_secret:
            return False

        timestamp = None
        signatures: list[str] = []

        for part in signature.split(","):
            key, separator, value = part.strip().partition("=")

            if not separator:
                continue

            if key == "t":
                if timestamp is not None:
                    return False
                timestamp = value

            elif key == "v1":
                _, colon, digest = value.partition(":")
                if colon:
                    signatures.append(digest)

        if not timestamp or not signatures:
            return False

        try:
            signed_at = int(timestamp)
        except ValueError:
            return False

        if abs(time.time() - signed_at) > 300:
            return False

        message = timestamp.encode("utf-8") + b"." + raw_body

        expected = hmac.new(
            signing_secret.encode("utf-8"),
            message,
            hashlib.sha512,
        ).hexdigest()

        return any(
            len(received) == 128
            and hmac.compare_digest(expected, received.lower())
            for received in signatures
        )

    # Legacy X-Paystack-Signature format.
    if not secret_key:
        return False

    expected = hmac.new(
        secret_key.encode("utf-8"),
        raw_body,
        hashlib.sha512,
    ).hexdigest()

    return hmac.compare_digest(expected, signature.lower())
