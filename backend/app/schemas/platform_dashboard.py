
from pydantic import BaseModel


class PlatformBusinessStats(BaseModel):
    total: int
    active: int
    suspended: int


class PlatformUserStats(BaseModel):
    total: int
    active: int
    inactive: int


class PlatformSubscriptionStats(BaseModel):
    total: int
    active: int
    trialing: int
    past_due: int
    canceled: int
    expired: int


class PlatformPaymentCurrencyTotal(BaseModel):
    currency: str
    amount_minor: int


class PlatformPaymentStats(BaseModel):
    total: int
    succeeded: int
    pending: int
    failed: int
    refunded: int
    totals_by_currency: list[PlatformPaymentCurrencyTotal]
    today_totals_by_currency: list[PlatformPaymentCurrencyTotal]
    month_totals_by_currency: list[PlatformPaymentCurrencyTotal]
    year_totals_by_currency: list[PlatformPaymentCurrencyTotal]


class PlatformDashboardOut(BaseModel):
    businesses: PlatformBusinessStats
    users: PlatformUserStats
    subscriptions: PlatformSubscriptionStats
    payments: PlatformPaymentStats
