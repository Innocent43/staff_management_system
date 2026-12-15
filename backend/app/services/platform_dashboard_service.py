
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from datetime import datetime, timezone
from app.models.business import Business
from app.models.user import User
from app.models.business_subscription import BusinessSubscription
from app.models.payment_transaction import PaymentTransaction
from app.models.enums import SubscriptionStatus, PaymentStatus



def _get_revenue_totals(db: Session, start_at=None):
    query = (
        select(
            PaymentTransaction.currency.label("currency"),
            func.sum(PaymentTransaction.amount_minor).label("amount_minor"),
        )
        .where(PaymentTransaction.status == PaymentStatus.succeeded)
    )

    if start_at is not None:
        query = query.where(PaymentTransaction.paid_at >= start_at)

    rows = db.execute(
        query.group_by(PaymentTransaction.currency)
    ).mappings().all()

    return [
        {
            "currency": row["currency"],
            "amount_minor": row["amount_minor"] or 0,
        }
        for row in rows
    ]



def get_platform_dashboard(db: Session):
    businesses = db.execute(
        select(
            func.count(Business.id).label("total"),
            func.count(Business.id).filter(
                Business.is_suspended.is_(False)
            ).label("active"),
            func.count(Business.id).filter(
                Business.is_suspended.is_(True)
            ).label("suspended"),
        )
    ).mappings().one()

    users = db.execute(
        select(
            func.count(User.id).label("total"),
            func.count(User.id).filter(
                User.is_active.is_(True)
            ).label("active"),
            func.count(User.id).filter(
                User.is_active.is_(False)
            ).label("inactive"),
        )
    ).mappings().one()

    subscriptions = db.execute(
        select(
            func.count(BusinessSubscription.id).label("total"),
            *[
                func.count(BusinessSubscription.id)
                .filter(BusinessSubscription.status == status)
                .label(status.value)
                for status in SubscriptionStatus
            ],
        )
    ).mappings().one()

    payments = db.execute(
        select(
            func.count(PaymentTransaction.id).label("total"),
            *[
                func.count(PaymentTransaction.id)
                .filter(PaymentTransaction.status == status)
                .label(status.value)
                for status in PaymentStatus
            ],
        )
    ).mappings().one()

    now = datetime.now(timezone.utc)

    today_start = now.replace(
    hour=0, minute=0, second=0, microsecond=0
    )

    month_start = today_start.replace(day=1)

    year_start = today_start.replace(
    month=1, day=1
    )

    return {
        "businesses": dict(businesses),
        "users": dict(users),
        "subscriptions": dict(subscriptions),
        "payments": {
            **dict(payments),
            "totals_by_currency": _get_revenue_totals(db),
            "today_totals_by_currency": _get_revenue_totals(db, today_start),
            "month_totals_by_currency": _get_revenue_totals(db, month_start),
            "year_totals_by_currency": _get_revenue_totals(db, year_start),
        },
    }
