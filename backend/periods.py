"""Inclusive date ranges and calendar based budget calculations."""
from calendar import monthrange
from datetime import date
from decimal import Decimal, ROUND_HALF_UP

from fastapi import HTTPException


def resolve_period(
    month: str | None,
    start_date: date | None,
    end_date: date | None,
    *,
    default_to_month: bool = False,
) -> tuple[date, date] | None:
    if start_date is not None or end_date is not None:
        if month is not None:
            raise HTTPException(422, "Choose a month or a date range")
        if start_date is None or end_date is None:
            raise HTTPException(422, "Provide both start_date and end_date")
        if end_date < start_date:
            raise HTTPException(422, "End date must be on or after start date")
        return start_date, end_date
    if month is not None or default_to_month:
        try:
            first = date.fromisoformat((month or date.today().strftime("%Y-%m")) + "-01")
            return first, first.replace(day=monthrange(first.year, first.month)[1])
        except ValueError:
            raise HTTPException(422, "Use a valid month in YYYY-MM format")
    return None


def budget_for_period(monthly_budget: float, start: date, end: date) -> Decimal:
    """Prorate each calendar month by the fraction of its days in the range."""
    total = Decimal("0")
    cursor = start
    while True:
        days_in_month = monthrange(cursor.year, cursor.month)[1]
        month_end = cursor.replace(day=days_in_month)
        last = min(month_end, end)
        days = (last - cursor).days + 1
        total += Decimal(str(monthly_budget)) * Decimal(days) / Decimal(days_in_month)
        if last == end:
            break
        cursor = date.fromordinal(last.toordinal() + 1)
    return total.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
