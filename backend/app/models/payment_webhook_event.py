from datetime import datetime
from typing import Any

from sqlalchemy import (
    DateTime,
    Integer,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class PaymentWebhookEvent(Base):
    __tablename__ = "payment_webhook_events"

    __table_args__ = (
        UniqueConstraint(
            "payment_provider",
            "provider_event_id",
            name="uq_payment_webhook_provider_event",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    payment_provider: Mapped[str] = mapped_column(String(50))
    provider_event_id: Mapped[str] = mapped_column(String(255))
    event_type: Mapped[str] = mapped_column(String(150))

    payload: Mapped[dict[str, Any]] = mapped_column(JSONB)

    attempts: Mapped[int] = mapped_column(
        Integer,
        default=0,
        server_default="0",
    )

    received_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
    )

    processed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    processing_error: Mapped[str | None] = mapped_column(
        String(1000),
        nullable=True,
    )