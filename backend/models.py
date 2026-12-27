from datetime import date

from sqlmodel import Field, SQLModel


class Category(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(unique=True, index=True)
    monthly_budget: float


class Expense(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    description: str
    amount: float
    expense_date: date = Field(default_factory=date.today, index=True)
    category_id: int = Field(foreign_key="category.id", index=True)
