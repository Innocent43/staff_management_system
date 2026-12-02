
import base64
import binascii
import os

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.core.config import settings


class FaceEncryptionError(Exception):
    """Raised when biometric template encryption or decryption fails."""


def _get_encryption_key() -> bytes:
    encoded_key = settings.face_encryption_key

    if not encoded_key:
        raise FaceEncryptionError(
            "Face encryption is not configured."
        )

    try:
        key = base64.b64decode(encoded_key, validate=True)
    except (ValueError, binascii.Error) as exc:
        raise FaceEncryptionError(
            "Face encryption key must be valid Base64."
        ) from exc

    if len(key) != 32:
        raise FaceEncryptionError(
            "Face encryption key must decode to exactly 32 bytes."
        )

    return key


def _get_associated_data(
    membership_id: int,
    key_version: int,
) -> bytes:
    return (
        f"stafftrack-face:{membership_id}:{key_version}"
    ).encode("utf-8")


def encrypt_face_template(
    template: bytes,
    membership_id: int,
) -> tuple[bytes, int]:
    if not template:
        raise FaceEncryptionError("Face template cannot be empty.")

    if membership_id <= 0:
        raise FaceEncryptionError("Invalid membership ID.")

    key_version = settings.face_encryption_key_version
    nonce = os.urandom(12)

    encrypted = AESGCM(_get_encryption_key()).encrypt(
        nonce,
        template,
        _get_associated_data(membership_id, key_version),
    )

    return nonce + encrypted, key_version


def decrypt_face_template(
    encrypted_template: bytes,
    membership_id: int,
    key_version: int,
) -> bytes:
    if membership_id <= 0:
        raise FaceEncryptionError("Invalid membership ID.")

    if key_version != settings.face_encryption_key_version:
        raise FaceEncryptionError(
            "Encryption key version is unavailable."
        )

    if len(encrypted_template) < 29:
        raise FaceEncryptionError("Invalid encrypted face template.")

    nonce = encrypted_template[:12]
    ciphertext = encrypted_template[12:]

    try:
        return AESGCM(_get_encryption_key()).decrypt(
            nonce,
            ciphertext,
            _get_associated_data(membership_id, key_version),
        )
    except InvalidTag as exc:
        raise FaceEncryptionError(
            "Face template could not be decrypted or its authentication failed."
        ) from exc
