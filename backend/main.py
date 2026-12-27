from contextlib import asynccontextmanager
from datetime import date

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func
from sqlalchemy import func
from sqlmodel import SQLModel, Session, select

from database import create_db_and_tables, get_session
from models import Category, Expense

# Input and Output Schemas (not DB tables)
class CategoryCreate(SQLModel):
    name: str
    monthly_budget: float

class ExpenseCreate(SQLModel):
    description: str
    amount: float
    expense_date: date | None = None
    category_id: int

class CategorySummary(SQLModel):
    category_id: int
    category_name: str
    monthly_budget: float
    total_spent: float
    remaining: float


# app startup and configuration
@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db_and_tables()
    yield

app = FastAPI(title="Expense & Budget Tracker API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

#category endpoints

@app.post("/categories", response_model=Category, status_code=201)
def create_category(
    category_data: CategoryCreate,
    session: Session = Depends(get_session),
):
    existing = session.exec(
        select(Category).where(Category.name == category_data.name)
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Category name already exists")
    
    db_category = Category.model_validate(category_data)
    session.add(db_category)
    session.commit()
    session.refresh(db_category)
    return db_category

@app.get("/categories", response_model=list[Category])
def get_categories(session: Session = Depends(get_session)):
    statement = select(Category)
    return session.exec(statement).all()


# expense endpoints

@app.post("/expenses", response_model=Expense, status_code=201)
def create_expense(
    expense_data: ExpenseCreate,
    session: Session = Depends(get_session),
):
    category = session.get(Category, expense_data.category_id)
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    # exclude_none=True lets Expense's default_factory fill in today's date if omitted
    db_expense = Expense(**expense_data.model_dump(exclude_none=True))
    session.add(db_expense)
    session.commit()
    session.refresh(db_expense)
    return db_expense


@app.get("/expenses", response_model=list[Expense])
def get_expenses(
    category_id: int | None = None,
    session: Session = Depends(get_session),
):
    statement = select(Expense)
    if category_id is not None:
        statement = statement.where(Expense.category_id == category_id)
    return session.exec(statement).all()


@app.delete("/expenses/{expense_id}", status_code=204)
def delete_expense(
    expense_id: int,
    session: Session = Depends(get_session),
):
    expense = session.get(Expense, expense_id)
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    session.delete(expense)
    session.commit()
    return None


# budget analytics endpoint

@app.get("/summary", response_model=list[CategorySummary])
def get_budget_summary(session: Session = Depends(get_session)):
    statement = (
        select(
            Category.id,
            Category.name,
            Category.monthly_budget,
            func.coalesce(func.sum(Expense.amount), 0.0).label("total_spent"),
        )
        .outerjoin(Expense, Category.id == Expense.category_id)
        .group_by(Category.id, Category.name, Category.monthly_budget)
    )
    rows = session.exec(statement).all()

    return [
        CategorySummary(
            category_id=cat_id,
            category_name=name,
            monthly_budget=budget,
            total_spent=round(total_spent, 2),
            remaining=round(budget - total_spent, 2),
        )
        for cat_id, name, budget, total_spent in rows
    ]
    

