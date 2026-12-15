from datetime import datetime

from sqlalchemy import (
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    String,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base
from app.models.enums import ManualPaymentStatus


class ManualPaymentSubmission(Base):
    __tablename__ = "manual_payment_submissions"

    id: Mapped[int] = mapped_column(primary_key=True)

    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="RESTRICT"),
        index=True,
    )

    subscription_id: Mapped[int] = mapped_column(
        ForeignKey("business_subscriptions.id", ondelete="RESTRICT"),
        index=True,
    )

    submitted_by_user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
    )

    amount_minor: Mapped[int] = mapped_column(Integer)
    currency: Mapped[str] = mapped_column(String(3))

    bank_reference: Mapped[str] = mapped_column(String(255))
    proof_file_url: Mapped[str] = mapped_column(String(1000))

    status: Mapped[ManualPaymentStatus] = mapped_column(
        Enum(
            ManualPaymentStatus,
            name="manual_payment_status",
            native_enum=False,
            values_callable=lambda items: [item.value for item in items],
        ),
        default=ManualPaymentStatus.pending,
    )

    reviewed_by_admin_id: Mapped[int | None] = mapped_column(
        ForeignKey("platform_admins.id", ondelete="SET NULL"),
        nullable=True,
    )

    reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    rejection_reason: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    payment_transaction_id: Mapped[int | None] = mapped_column(
        ForeignKey("payment_transactions.id", ondelete="SET NULL"),
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
    )