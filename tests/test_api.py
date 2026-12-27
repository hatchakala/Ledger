import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import SQLModel, Session, create_engine

from backend.database import get_session
from backend.main import app


@pytest.fixture
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    SQLModel.metadata.create_all(engine)

    def test_session():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_session] = test_session
    # Avoid running the production lifespan against the user's database.
    yield TestClient(app)
    app.dependency_overrides.clear()
    engine.dispose()


def test_monthly_summary_and_expense_updates(client):
    category = client.post("/categories", json={"name": "Food", "monthly_budget": 200}).json()
    expense = {"description": "Lunch", "amount": 12.50, "expense_date": "2026-12-05", "category_id": category["id"]}
    created = client.post("/expenses", json=expense)
    assert created.status_code == 201
    assert client.post("/expenses", json={**expense, "expense_date": "2026-11-05"}).status_code == 201
    summary = client.get("/summary?month=2026-12").json()
    assert summary["total_spent"] == 12.5
    assert summary["remaining"] == 187.5
    assert summary["expense_count"] == 1
    expense_id = created.json()["id"]
    assert client.put(f"/expenses/{expense_id}", json={**expense, "amount": 20}).json()["amount"] == 20
    assert client.delete(f"/expenses/{expense_id}").status_code == 204
    assert client.delete(f"/categories/{category['id']}").status_code == 409


def test_validation_and_category_lifecycle(client):
    assert client.post("/categories", json={"name": "  ", "monthly_budget": 1}).status_code == 422
    category = client.post("/categories", json={"name": " Travel ", "monthly_budget": 100}).json()
    assert category["name"] == "Travel"
    assert client.post("/categories", json={"name": "Travel", "monthly_budget": 1}).status_code == 409
    assert client.put(f"/categories/{category['id']}", json={"name": "Trips", "monthly_budget": 120}).status_code == 200
    assert client.post("/expenses", json={"description": "x", "amount": -1, "category_id": category["id"]}).status_code == 422
    assert client.get("/summary?month=2026-13").status_code == 422
    assert client.delete(f"/categories/{category['id']}").status_code == 204


def test_missing_category(client):
    assert client.post("/expenses", json={"description": "Coffee", "amount": 3, "category_id": 999}).status_code == 404
    assert client.delete("/expenses/999").status_code == 404


def test_default_month_and_expense_filters(client):
    category = client.post("/categories", json={"name": "Transport", "monthly_budget": 0}).json()
    for day in ["2026-11-30", "2026-12-01"]:
        response = client.post("/expenses", json={
            "description": "Bus", "amount": 3.25,
            "expense_date": day, "category_id": category["id"],
        })
        assert response.status_code == 201
    assert client.get("/summary").status_code == 200
    filtered = client.get(f"/expenses?month=2026-12&category_id={category['id']}").json()
    assert len(filtered) == 1
    assert filtered[0]["expense_date"] == "2026-12-01"
    assert client.get("/summary?month=2026-12").json()["remaining"] == -3.25
