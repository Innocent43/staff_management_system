
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import ManualPaymentStatus, PaymentStatus


class ManualPaymentCreate(BaseModel):
    subscription_id: int = Field(gt=0)
    amount_minor: int = Field(gt=0)
    currency: str = Field(min_length=3, max_length=3)
    bank_reference: str = Field(min_length=2, max_length=255)
    proof_file_url: str = Field(min_length=1, max_length=1000)

    @field_validator("currency")
    @classmethod
    def normalize_currency(cls, value: str) -> str:
        return value.strip().upper()

    @field_validator("bank_reference")
    @classmethod
    def normalize_reference(cls, value: str) -> str:
        return value.strip()


class ManualPaymentReview(BaseModel):
    rejection_reason: str | None = Field(default=None, max_length=500)


class ManualPaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_id: int
    subscription_id: int
    submitted_by_user_id: int
    amount_minor: int
    currency: str
    bank_reference: str
    proof_file_url: str
    status: ManualPaymentStatus
    reviewed_by_admin_id: int | None
    reviewed_at: datetime | None
    rejection_reason: str | None
    payment_transaction_id: int | None
    created_at: datetime


class PaymentTransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_id: int
    subscription_id: int | None
    amount_minor: int
    currency: str
    status: PaymentStatus
    payment_method: str | None
    description: str | None
    paid_at: datetime | None
    created_at: datetime
    updated_at: datetime
