from datetime import date
from decimal import Decimal

from pydantic import field_validator
from sqlmodel import Field, SQLModel


class CategoryInput(SQLModel):
    name: str = Field(min_length=1, max_length=60)
    monthly_budget: Decimal = Field(ge=0, max_digits=12, decimal_places=2)

    @field_validator("name", mode="before")
    @classmethod
    def trim_name(cls, value):
        return value.strip() if isinstance(value, str) else value


class ExpenseInput(SQLModel):
    description: str = Field(min_length=1, max_length=160)
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    expense_date: date = Field(default_factory=date.today)
    category_id: int = Field(gt=0)

    @field_validator("description", mode="before")
    @classmethod
    def trim_description(cls, value):
        return value.strip() if isinstance(value, str) else value


class CategorySummary(SQLModel):
    category_id: int
    category_name: str
    monthly_budget: float
    period_budget: float
    total_spent: float
    remaining: float


class SpendingInsight(SQLModel):
    title: str
    detail: str
    potential_savings: float | None = None


class MonthlySpending(SQLModel):
    month: str
    total_spent: float
    expense_count: int


class Summary(SQLModel):
    month: str
    start_date: date
    end_date: date
    period_days: int
    total_spent: float
    total_budget: float
    remaining: float
    expense_count: int
    categories: list[CategorySummary]
    insights: list[SpendingInsight]
    months: list[MonthlySpending]
