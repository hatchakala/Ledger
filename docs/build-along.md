# Build a small tracker yourself

This guided lab builds a separate practice app. Type each file yourself. Run each step before moving on. Use a practice folder so your real Ledger data stays untouched.

## 1. Start with Python

Create a folder named `tracker-practice`, open a terminal there, and create a virtual environment as shown in the README. Activate it, then install the backend libraries.

```bash
python -m pip install fastapi sqlmodel uvicorn
```

Create `totals.py`

```python
def total_expenses(expenses):
    total = 0
    for expense in expenses:
        total += expense["amount"]
    return total

items = [{"amount": 12}, {"amount": 8}]
print(total_expenses(items))
```

Run `python totals.py`. The output is 20. Change the second amount and predict the new output. Add a test call with an empty list.

## 2. Create a route

Create `app.py`

```python
from fastapi import FastAPI

app = FastAPI()

@app.get("/hello")
def hello():
    return {"message": "Hello from the tracker"}
```

Run `python -m uvicorn app:app --reload --port 8001`. Open `http://127.0.0.1:8001/docs`. Try the hello endpoint. The first `app` in `app:app` is the filename and the second is the variable inside it.

## 3. Save data to SQLite

Replace `app.py` with the following. Read the comments and predict which lines run at startup and which run for each request.

```python
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from sqlmodel import Field, SQLModel, Session, create_engine, select

class Expense(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    description: str
    amount: float

class ExpenseInput(SQLModel):
    description: str = Field(min_length=1)
    amount: float = Field(gt=0)

engine = create_engine(
    "sqlite:///practice.db",
    connect_args={"check_same_thread": False},
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    SQLModel.metadata.create_all(engine)
    yield

app = FastAPI(lifespan=lifespan)

def get_session():
    with Session(engine) as session:
        yield session

@app.get("/expenses")
def list_expenses(session: Session = Depends(get_session)):
    return session.exec(select(Expense)).all()

@app.post("/expenses", status_code=201)
def create_expense(data: ExpenseInput, session: Session = Depends(get_session)):
    expense = Expense.model_validate(data)
    session.add(expense)
    session.commit()
    session.refresh(expense)
    return expense
```

Restart if the reload process stopped. Use `/docs` to create an expense with a description and amount. Then call GET. Restart the server and call GET again. The row remains in `practice.db`.

`table=True` makes the class a database table. `ExpenseInput` describes incoming data. `yield` supplies a session to the route while the context manager keeps its lifetime bounded. `add` stages the object, `commit` writes it, and `refresh` loads values such as its generated ID.

This exercise uses floats to keep the first example short. For more demanding money calculations, study decimal or integer minor-unit storage and plan a data migration.

## 4. Create the React frontend

In another terminal in the practice folder, scaffold a React project and install its dependencies.

```bash
npm create vite@latest web -- --template react
cd web
npm install
```

Create or replace `vite.config.js` with the following. The development server forwards requests to your practice API on port 8001.

```javascript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8001',
        rewrite: path => path.replace(/^\/api/, ''),
      },
    },
  },
});
```

Replace `src/App.jsx` with the following

```jsx
import { useEffect, useState } from 'react';

export default function App() {
  const [expenses, setExpenses] = useState([]);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');

  async function loadExpenses() {
    const response = await fetch('/api/expenses');
    if (!response.ok) throw new Error('Could not load expenses');
    setExpenses(await response.json());
  }

  useEffect(() => {
    loadExpenses().catch(err => setError(err.message));
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    try {
      const response = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description, amount: Number(amount) }),
      });
      if (!response.ok) throw new Error('Could not save expense');
      setDescription('');
      setAmount('');
      await loadExpenses();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main>
      <h1>My expenses</h1>
      <form onSubmit={handleSubmit}>
        <label>
          Description
          <input required value={description}
            onChange={event => setDescription(event.target.value)}/>
        </label>
        <label>
          Amount
          <input required type="number" min="0.01" step="0.01"
            value={amount} onChange={event => setAmount(event.target.value)}/>
        </label>
        <button type="submit">Add expense</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <ul>
        {expenses.map(expense => (
          <li key={expense.id}>
            {expense.description} — {expense.amount.toFixed(2)}
          </li>
        ))}
      </ul>
    </main>
  );
}
```

The Vite template imports its own starter styles. Remove the `./index.css` import in `src/main.jsx` if you want a plain page while learning. Run `npm run dev` and open the URL printed in the terminal.

Type an expense and submit it. Follow the value through `onChange`, state, `handleSubmit`, JSON, the FastAPI route, the database, and the refreshed list.

## 5. Style and extend

Create `src/practice.css`, import it from `App.jsx`, and add a few rules

```css
main {
  max-width: 640px;
  margin: 2rem auto;
  padding: 1rem;
}
form {
  display: grid;
  gap: 1rem;
}
label {
  display: grid;
  gap: .4rem;
}
input, button {
  padding: .7rem;
  font: inherit;
}
```

Now add a total by using `expenses.reduce`. Add a delete route and a button for each row. Next add a category table and let each expense reference its category ID. Finally add dates and filter totals by month.

## 6. Test your understanding

Without looking at the example, explain these questions

- Why does changing a React state value update the screen?
- What happens if the API returns 422?
- Why does a database row survive a server restart?
- What is the difference between an HTTP method and a Python function?
- Where would you change the code to reject a negative amount?

For each answer, locate the line that demonstrates it. Then compare your practice app to Ledger's corresponding files. Commit each working milestone with a lowercase message.
