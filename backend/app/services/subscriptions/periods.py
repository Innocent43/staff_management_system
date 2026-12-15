
import calendar
from datetime import datetime


def add_billing_interval(start: datetime, interval: str) -> datetime:
    """Add one monthly or yearly billing period without overflowing dates."""

    if interval == "monthly":
        month = start.month + 1
        year = start.year

        if month > 12:
            month = 1
            year += 1

        day = min(
            start.day,
            calendar.monthrange(year, month)[1],
        )

        return start.replace(year=year, month=month, day=day)

    if interval == "yearly":
        year = start.year + 1
        day = min(
            start.day,
            calendar.monthrange(year, start.month)[1],
        )

        return start.replace(year=year, day=day)

    raise ValueError(f"Unsupported billing interval: {interval}")
