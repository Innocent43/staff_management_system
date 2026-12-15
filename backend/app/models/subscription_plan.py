from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base
from app.models.enums import BillingInterval


class SubscriptionPlan(Base):
    __tablename__ = "subscription_plans"

    id: Mapped[int] = mapped_column(primary_key=True)

    code: Mapped[str] = mapped_column(
        String(50),
        unique=True,
        index=True,
    )

    name: Mapped[str] = mapped_column(String(100))
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        server_default="true",
    )

    is_public: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        server_default="true",
    )

    sort_order: Mapped[int] = mapped_column(
        Integer,
        default=0,
        server_default="0",
    )

    max_employees: Mapped[int | None] = mapped_column(Integer, nullable=True)
    max_workplaces: Mapped[int | None] = mapped_column(Integer, nullable=True)

    # Configurable feature access, e.g. face_verification: true.
    features: Mapped[dict] = mapped_column(
        JSONB,
        default=dict,
        server_default=text("'{}'::jsonb"),
    )

    trial_days: Mapped[int] = mapped_column(
        Integer,
        default=0,
        server_default="0",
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


class SubscriptionPrice(Base):
    __tablename__ = "subscription_prices"

    __table_args__ = (
        UniqueConstraint(
            "plan_id",
            "currency",
            "billing_interval",
            name="uq_subscription_price_plan_currency_interval",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    plan_id: Mapped[int] = mapped_column(
        ForeignKey("subscription_plans.id", ondelete="CASCADE"),
        index=True,
    )

    currency: Mapped[str] = mapped_column(String(3))

    # Store minor units: kobo for NGN, cents for USD.
    amount_minor: Mapped[int] = mapped_column(Integer)

    billing_interval: Mapped[BillingInterval] = mapped_column(
        Enum(
            BillingInterval,
            name="billing_interval",
            native_enum=False,
            values_callable=lambda items: [item.value for item in items],
        ),
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        server_default="true",
    )

    payment_provider: Mapped[str | None] = mapped_column(
        String(50),
        nullable=True,
    )

    provider_price_id: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
    )