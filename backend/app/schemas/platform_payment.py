
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import PaymentStatus


class ManualPaymentRecord(BaseModel):
    business_id: int = Field(gt=0)
    plan_id: int = Field(gt=0)
    price_id: int = Field(gt=0)

    amount_minor: int = Field(gt=0)
    currency: str = Field(min_length=3, max_length=3)

    bank_reference: str = Field(min_length=3, max_length=255)
    paid_at: datetime | None = None
    notes: str | None = Field(default=None, max_length=500)

    @field_validator("currency")
    @classmethod
    def normalize_currency(cls, value: str) -> str:
        return value.strip().upper()

    @field_validator("bank_reference")
    @classmethod
    def normalize_bank_reference(cls, value: str) -> str:
        return value.strip()


class ManualPaymentRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_id: int
    subscription_id: int | None
    payment_provider: str
    provider_payment_id: str | None
    amount_minor: int
    currency: str
    status: PaymentStatus
    payment_method: str | None
    description: str | None
    paid_at: datetime | None
    created_at: datetime




class PlatformPaymentTransactionOut(BaseModel):
    id: int
    business_id: int
    business_name: str
    payment_provider: str
    provider_payment_id: str | None
    amount_minor: int
    currency: str
    status: PaymentStatus
    payment_method: str | None
    description: str | None
    paid_at: datetime | None
    created_at: datetime


class PlatformPaymentListOut(BaseModel):
    items: list[PlatformPaymentTransactionOut]
    total: int
    limit: int
    offset: int
