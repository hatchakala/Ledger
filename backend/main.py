from contextlib import asynccontextmanager
from datetime import date
from decimal import Decimal
import os

from fastapi import Depends, FastAPI, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session, select

from .database import create_db_and_tables, get_session
from .insights import spending_insights
from .models import Category, Expense
from .periods import budget_for_period, resolve_period
from .schemas import CategoryInput, CategorySummary, ExpenseInput, MonthlySpending, Summary


@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db_and_tables()
    yield


app = FastAPI(title="Expense Tracker API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(","),
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type"],
)


def get_category_or_404(category_id: int, session: Session) -> Category:
    category = session.get(Category, category_id)
    if category is None:
        raise HTTPException(status_code=404, detail="Category not found")
    return category


def get_expense_or_404(expense_id: int, session: Session) -> Expense:
    expense = session.get(Expense, expense_id)
    if expense is None:
        raise HTTPException(status_code=404, detail="Expense not found")
    return expense


def check_category_name(name: str, session: Session, current_id: int | None = None):
    existing = session.exec(select(Category).where(Category.name == name)).first()
    if existing and existing.id != current_id:
        raise HTTPException(status_code=409, detail="Category name already exists")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/categories", response_model=list[Category])
def list_categories(session: Session = Depends(get_session)):
    return session.exec(select(Category).order_by(Category.name)).all()


@app.post("/categories", response_model=Category, status_code=201)
def create_category(data: CategoryInput, session: Session = Depends(get_session)):
    check_category_name(data.name, session)
    category = Category(name=data.name, monthly_budget=float(data.monthly_budget))
    session.add(category)
    session.commit()
    session.refresh(category)
    return category


@app.put("/categories/{category_id}", response_model=Category)
def update_category(category_id: int, data: CategoryInput, session: Session = Depends(get_session)):
    category = get_category_or_404(category_id, session)
    check_category_name(data.name, session, category_id)
    category.name = data.name
    category.monthly_budget = float(data.monthly_budget)
    session.add(category)
    session.commit()
    session.refresh(category)
    return category


@app.delete("/categories/{category_id}", status_code=204)
def delete_category(category_id: int, session: Session = Depends(get_session)):
    category = get_category_or_404(category_id, session)
    if session.exec(select(Expense).where(Expense.category_id == category_id)).first():
        raise HTTPException(status_code=409, detail="Move or delete this category's expenses first")
    session.delete(category)
    session.commit()
    return Response(status_code=204)


@app.get("/expenses", response_model=list[Expense])
def list_expenses(
    month: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    start_date: date | None = None,
    end_date: date | None = None,
    category_id: int | None = None,
    session: Session = Depends(get_session),
):
    statement = select(Expense)
    period = resolve_period(month, start_date, end_date)
    if period:
        start, end = period
        statement = statement.where(Expense.expense_date >= start, Expense.expense_date <= end)
    if category_id is not None:
        statement = statement.where(Expense.category_id == category_id)
    return session.exec(statement.order_by(Expense.expense_date.desc(), Expense.id.desc())).all()


@app.post("/expenses", response_model=Expense, status_code=201)
def create_expense(data: ExpenseInput, session: Session = Depends(get_session)):
    get_category_or_404(data.category_id, session)
    expense = Expense(**data.model_dump(exclude={"amount"}), amount=float(data.amount))
    session.add(expense)
    session.commit()
    session.refresh(expense)
    return expense


@app.put("/expenses/{expense_id}", response_model=Expense)
def update_expense(expense_id: int, data: ExpenseInput, session: Session = Depends(get_session)):
    expense = get_expense_or_404(expense_id, session)
    get_category_or_404(data.category_id, session)
    for key, value in data.model_dump().items():
        setattr(expense, key, float(value) if key == "amount" else value)
    session.add(expense)
    session.commit()
    session.refresh(expense)
    return expense


@app.delete("/expenses/{expense_id}", status_code=204)
def delete_expense(expense_id: int, session: Session = Depends(get_session)):
    session.delete(get_expense_or_404(expense_id, session))
    session.commit()
    return Response(status_code=204)


@app.get("/summary", response_model=Summary)
def get_summary(
    month: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    start_date: date | None = None,
    end_date: date | None = None,
    session: Session = Depends(get_session),
):
    start, end = resolve_period(month, start_date, end_date, default_to_month=True)
    categories = session.exec(select(Category).order_by(Category.name)).all()
    expenses = session.exec(
        select(Expense).where(Expense.expense_date >= start, Expense.expense_date <= end)
    ).all()
    totals: dict[int, Decimal] = {}
    monthly_totals: dict[str, Decimal] = {}
    monthly_counts: dict[str, int] = {}
    for expense in expenses:
        totals[expense.category_id] = totals.get(expense.category_id, Decimal("0")) + Decimal(str(expense.amount))
        key = expense.expense_date.strftime("%Y-%m")
        monthly_totals[key] = monthly_totals.get(key, Decimal("0")) + Decimal(str(expense.amount))
        monthly_counts[key] = monthly_counts.get(key, 0) + 1
    rows = []
    for category in categories:
        spent = totals.get(category.id, Decimal("0"))
        period_budget = budget_for_period(category.monthly_budget, start, end)
        rows.append(CategorySummary(
            category_id=category.id,
            category_name=category.name,
            monthly_budget=category.monthly_budget,
            period_budget=float(period_budget),
            total_spent=float(spent),
            remaining=float(period_budget - spent),
        ))
    budget = sum((Decimal(str(c.period_budget)) for c in rows), Decimal("0"))
    spent = sum(totals.values(), Decimal("0"))
    same_month = start.year == end.year and start.month == end.month
    return Summary(month=start.strftime("%Y-%m") if same_month else "",
                   start_date=start, end_date=end, period_days=(end - start).days + 1,
                   total_spent=float(spent), total_budget=float(budget),
                   remaining=float(budget - spent), expense_count=len(expenses), categories=rows,
                   insights=spending_insights(rows, expenses),
                   months=[MonthlySpending(month=key, total_spent=float(monthly_totals[key]),
                                           expense_count=monthly_counts[key])
                           for key in sorted(monthly_totals)])
