
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import BillingInterval, SubscriptionStatus
from app.services.subscriptions.feature_catalog import validate_feature_flags


class SubscriptionPriceCreate(BaseModel):
    currency: str = Field(min_length=3, max_length=3)
    amount_minor: int = Field(gt=0)
    billing_interval: BillingInterval
    payment_provider: str | None = Field(default=None, max_length=50)
    provider_price_id: str | None = Field(default=None, max_length=255)

    @field_validator("currency")
    @classmethod
    def normalize_currency(cls, value: str) -> str:
        return value.strip().upper()


class SubscriptionPriceUpdate(BaseModel):
    amount_minor: int | None = Field(default=None, gt=0)
    is_active: bool | None = None
    payment_provider: str | None = Field(default=None, max_length=50)
    provider_price_id: str | None = Field(default=None, max_length=255)


class SubscriptionPriceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    plan_id: int
    currency: str
    amount_minor: int
    billing_interval: BillingInterval
    is_active: bool
    payment_provider: str | None
    provider_price_id: str | None
    created_at: datetime


class SubscriptionPlanCreate(BaseModel):
    code: str = Field(min_length=2, max_length=50)
    name: str = Field(min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=500)
    is_active: bool = True
    is_public: bool = True
    sort_order: int = 0
    max_employees: int | None = Field(default=None, ge=1)
    max_workplaces: int | None = Field(default=None, ge=1)
    features: dict[str, bool] = Field(default_factory=dict)

    @field_validator("features")
    @classmethod
    def validate_features(cls, value: dict[str, bool]) -> dict[str, bool]:
        validate_feature_flags(value)
        return value
    trial_days: int = Field(default=0, ge=0)


class SubscriptionPlanUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=500)
    is_active: bool | None = None
    is_public: bool | None = None
    sort_order: int | None = None
    max_employees: int | None = Field(default=None, ge=1)
    max_workplaces: int | None = Field(default=None, ge=1)
    features: dict[str, bool] | None = None

    @field_validator("features")
    @classmethod
    def validate_features(
        cls,
        value: dict[str, bool] | None,
    ) -> dict[str, bool] | None:
        if value is not None:
            validate_feature_flags(value)
        return value
    trial_days: int | None = Field(default=None, ge=0)


class SubscriptionPlanOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    description: str | None
    is_active: bool
    is_public: bool
    sort_order: int
    max_employees: int | None
    max_workplaces: int | None
    features: dict[str, bool]
    trial_days: int
    created_at: datetime
    updated_at: datetime


class SubscriptionPlanDetailOut(SubscriptionPlanOut):
    prices: list[SubscriptionPriceOut] = Field(default_factory=list)


class BusinessSubscriptionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_id: int
    plan_id: int
    price_id: int | None
    status: SubscriptionStatus
    payment_provider: str | None
    billing_method: str | None
    trial_starts_at: datetime | None
    trial_ends_at: datetime | None
    current_period_starts_at: datetime | None
    current_period_ends_at: datetime | None
    cancel_at_period_end: bool
    canceled_at: datetime | None
    created_at: datetime
    updated_at: datetime
