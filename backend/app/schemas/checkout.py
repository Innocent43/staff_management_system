
from typing import Literal

from pydantic import BaseModel, Field


class CheckoutCreate(BaseModel):
    price_id: int = Field(gt=0)
    provider: Literal["paystack", "bachs"]


class CheckoutOut(BaseModel):
    payment_id: int
    reference: str
    checkout_url: str
    provider: Literal["paystack", "bachs"]
