from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class Business(Base):
    __tablename__ = "businesses"

    id: Mapped[int] = mapped_column(primary_key=True)

    name: Mapped[str] = mapped_column(String(150))

    timezone: Mapped[str] = mapped_column(String(50))

    currency: Mapped[str] = mapped_column(
        String(3),
        default="NGN",
    )

    open_shift_extra_hours: Mapped[int] = mapped_column(
        Integer,
        default=4,
        server_default="4",
    )

    # Platform administrator suspension.
    is_suspended: Mapped[bool] = mapped_column(
        default=False,
        server_default="false",
    )

    suspension_reason: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )

    suspended_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    suspended_by_admin_id: Mapped[int | None] = mapped_column(
        ForeignKey(
        "platform_admins.id",
        ondelete="SET NULL",
        name="fk_businesses_suspended_by_admin_id_platform_admins",
    ),
    nullable=True,
)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )
