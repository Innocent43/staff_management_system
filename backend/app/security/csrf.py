from urllib.parse import urlparse

from fastapi import HTTPException, Request, status

from app.core.config import settings


def verify_request_origin(request: Request) -> None:
    origin = request.headers.get("origin")

    if not origin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Request origin is required",
        )

    expected = urlparse(settings.frontend_url)
    received = urlparse(origin)

    expected_origin = (
        expected.scheme,
        expected.netloc,
    )

    received_origin = (
        received.scheme,
        received.netloc,
    )

    if received_origin != expected_origin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid request origin",
        )