# Learn to build Ledger

Work through these lessons in order. Type the examples yourself, predict the result, run them, and explain the result aloud. Make changes on a separate Git branch while learning.

## 1. Understand the whole system

A frontend runs in the browser and displays information. A backend runs on a server and handles requests. A database stores information between sessions. An API is the agreement about which requests the backend accepts and what it returns.

When you add an expense

1. The React form stores what you type in component state.
2. The form sends a JSON request through `frontend/src/api.js`.
3. Vite forwards `/api/expenses` to FastAPI during local development.
4. FastAPI validates the input using `ExpenseInput` in `backend/schemas.py`.
5. The route checks that the category exists, then SQLModel saves the expense in SQLite.
6. FastAPI returns the saved row as JSON.
7. React reloads the monthly data and displays the updated totals.

Draw this flow on paper. Identify which step would fail if the backend stopped, and which would fail if the amount were negative.

## 2. Python fundamentals

Python uses indentation to group statements. Names hold values. A colon begins an indented block after statements such as `if` and `def`.

```python
description = "Lunch"       # string
amount = 12.50               # float
category_id = 1             # integer
expenses = [12.50, 8.00]      # list
expense = {"description": description, "amount": amount}  # dictionary

def total_spent(amounts):
    total = 0
    for amount in amounts:
        total += amount
    return total

if amount > 0:
    print(expense["description"], total_spent(expenses))
```

- `=` assigns a value. `==` compares values.
- `[]` creates a list or accesses an item. `{}` creates a dictionary.
- `def` defines a function. Parentheses contain parameters when defining it and arguments when calling it.
- `for` visits each item. `return` sends a result back to the caller.
- `+=` adds to an existing value.
- `None` represents the absence of a value.

Run the example in a file named `practice.py` with `python practice.py`. Add a second function that returns the remaining budget. Try an empty list and a budget smaller than the total.

### Types, classes, and dates

```python
from datetime import date

def remaining_budget(budget: float, spent: float) -> float:
    return budget - spent

class ExpenseDraft:
    def __init__(self, description: str, amount: float):
        self.description = description
        self.amount = amount

draft = ExpenseDraft("Bus", 3.50)
print(draft.description, remaining_budget(100, draft.amount))
print(date.today())
```

`import` brings in a name from a module. Type hints such as `: float` and `-> float` describe expected values. Python does not generally enforce them by itself. A class defines a kind of object. `__init__` initializes an instance, and `self` refers to that instance. In Ledger, SQLModel classes describe database rows.

Practice writing a class for a category with a name and monthly budget. Then create two instances and print their names.

## 3. HTTP and JSON

HTTP carries a request and a response. A request has a method, URL, and sometimes a body. A response has a status code and usually a body.

| Method | Ledger example | Purpose |
| --- | --- | --- |
| GET | `/categories` | Read categories |
| POST | `/expenses` | Create an expense |
| PUT | `/expenses/4` | Replace editable fields of expense 4 |
| DELETE | `/expenses/4` | Remove expense 4 |
| GET | `/summary?month=2026-12` | Read one month's totals |

JSON looks similar to a Python dictionary, but uses double-quoted keys and strings. JSON uses `true`, `false`, and `null` for values corresponding to Python's `True`, `False`, and `None`.

```json
{
  "description": "Lunch",
  "amount": 12.50,
  "expense_date": "2026-12-05",
  "category_id": 1
}
```

A 200 response means success, 201 means created, 204 means success with no response body, 404 means the requested resource was not found, 409 indicates a conflict, and 422 indicates invalid input.

Start the API using the README. Open `/docs`, try GET categories, create a category with POST, then use its returned ID to create an expense. Compare the request body to the response. Use a practice database for experiments by setting `DATABASE_URL` before starting the API.

## 4. FastAPI from scratch

Create a separate folder with a file named `practice_api.py` inside the activated Python environment. Install FastAPI and Uvicorn if needed. Start small

```python
from fastapi import FastAPI

app = FastAPI()

@app.get("/hello")
def hello():
    return {"message": "Hello"}
```

Run `python -m uvicorn practice_api:app --reload`. Open `http://127.0.0.1:8000/hello`. Stop the Ledger API first or choose another port.

The decorator `@app.get("/hello")` connects a function to a GET request. FastAPI turns a dictionary into JSON. Uvicorn runs the application. The colon in `practice_api:app` separates the module name from the application variable.

Add a validated input

```python
from pydantic import BaseModel, Field

class ExpenseInput(BaseModel):
    description: str = Field(min_length=1)
    amount: float = Field(gt=0)

@app.post("/expenses", status_code=201)
def create_expense(expense: ExpenseInput):
    return {"description": expense.description, "amount": expense.amount}
```

Place this after the first example in the same file. FastAPI reads the JSON body into an `ExpenseInput` object. `Field(gt=0)` requires a positive amount. Try a valid and invalid amount in `/docs`.

In Ledger, `Depends(get_session)` asks FastAPI to provide a database session for each request. A session tracks changes and writes them when you call `commit()`. Read `create_expense` in `backend/main.py` line by line.

## 5. SQL and persistent data

A table has columns and rows. A primary key identifies a row. A foreign key refers to a row in another table. Ledger's expense `category_id` refers to a category's `id`.

Practice reading SQL

```sql
SELECT id, description, amount FROM expense;
SELECT * FROM expense WHERE category_id = 1;
SELECT category_id, SUM(amount) AS total
FROM expense
GROUP BY category_id;
```

`SELECT` reads columns, `WHERE` filters rows, `SUM` adds values, and `GROUP BY` creates one group per category. A monthly query also filters `expense_date` between the start of the month and the start of the next month.

SQLModel lets Python describe tables and build queries

```python
from sqlmodel import Session, select
from backend.database import engine
from backend.models import Expense

with Session(engine) as session:
    expenses = session.exec(select(Expense)).all()
    for expense in expenses:
        print(expense.description, expense.amount)
```

Run this from the repository root after starting Ledger once to create its tables. `with` closes the session when the block finishes. `select` builds a query and `exec` runs it. Add a `.where(Expense.category_id == 1)` filter and compare results.

In Ledger, `create_db_and_tables()` creates missing tables. It does not alter existing tables. A migration records a planned change to the database structure.

## 6. JavaScript fundamentals

React uses JavaScript. Use `const` for a binding you will not reassign and `let` when you need to reassign it.

```javascript
const expenses = [
  { description: 'Lunch', amount: 12.5 },
  { description: 'Bus', amount: 3.5 },
];
const names = expenses.map(expense => expense.description);
const total = expenses.reduce((sum, expense) => sum + expense.amount, 0);
console.log(names, total);
```

An array is like a Python list. An object holds named properties. An arrow function such as `expense => expense.description` returns the description. `map` creates an array of transformed values. `filter` selects matching values. `reduce` combines values into one result.

An asynchronous request returns a promise. `await` pauses the current async function until the promise settles.

```javascript
async function loadCategories() {
  const response = await fetch('/api/categories');
  if (!response.ok) throw new Error('Could not load categories');
  return await response.json();
}
```

Use `try` and `catch` around a call to handle errors. Ledger centralizes this behavior in `frontend/src/api.js`.

## 7. React from scratch

A component is a function that returns JSX, which describes the interface. JSX resembles HTML and allows JavaScript expressions in braces.

```jsx
import React, { useState } from 'react';

function Counter() {
  const [count, setCount] = useState(0);
  return (
    <button onClick={() => setCount(count + 1)}>
      Count: {count}
    </button>
  );
}
```

`useState(0)` creates state with an initial value. The setter requests a new render. `onClick` receives a function to run when clicked. Use `className` for CSS classes.

Components receive inputs called props

```jsx
function ExpenseRow({ expense }) {
  return <li>{expense.description} — {expense.amount}</li>;
}

function ExpenseList({ expenses }) {
  return (
    <ul>
      {expenses.map(expense => (
        <ExpenseRow key={expense.id} expense={expense}/>
      ))}
    </ul>
  );
}
```

A stable `key` helps React identify each list item. Props flow from parent to child. State belongs in the component that needs to coordinate changes.

A controlled input connects its value to state

```jsx
function DescriptionField() {
  const [description, setDescription] = useState('');
  return (
    <input
      value={description}
      onChange={event => setDescription(event.target.value)}
    />
  );
}
```

`useEffect` runs work after rendering when its dependencies change. In Ledger, changing the month triggers a new request. The cleanup marks the old request inactive so a slower response cannot overwrite newer data.

Read `App`, `ExpenseForm`, and `TransactionsTable` in `frontend/src/main.jsx`. Trace how a click opens a modal, how form values are saved, and how a refresh updates the dashboard.

## 8. Build your own tracker

Create a new practice directory and work in these milestones

1. **Python only.** Store expenses in a list. Add functions to create, list, and total them. Test an empty list.
2. **HTTP API.** Expose GET and POST routes with FastAPI. Validate positive amounts. Try them in `/docs`.
3. **Database.** Define an expense table with SQLModel. Replace the list with a SQLite session. Restart and confirm the data remains.
4. **React.** Create a Vite React project with `npm create vite@latest`, choosing React and JavaScript. Fetch expenses and render them as a list.
5. **Forms.** Add controlled inputs, submit JSON, show errors, and refresh the list after success.
6. **Categories.** Add a category table and foreign key. Add a category selector and monthly totals.
7. **Finish.** Add editing, deletion, month filtering, responsive CSS, and automated tests. Verify each feature in the browser.

Commit each working milestone with a short description. For example

```bash
git status
git add .
git commit -m "add expense form and validation"
```

Check the files listed by `git status` before staging. Use `git diff` to inspect your changes and `git log --oneline` to review the history.

## 9. Practice independently

For each new feature, write down the input, expected output, database changes, API route, and UI behavior before coding. Implement one layer at a time. When something fails, read the terminal error, reproduce it with a small example, inspect the browser's Network panel, and check the API response. Use a test to capture the behavior once you understand it.

Suggested exercises

- Add a description search to your practice API and compare it with Ledger's client-side search.
- Write a test that confirms expenses in different months do not mix.
- Add a monthly expense count to a small dashboard.
- Rebuild one form without looking at the original code, then compare approaches.

Use the [Python tutorial](https://docs.python.org/3/tutorial/), [FastAPI tutorial](https://fastapi.tiangolo.com/tutorial/), [React learning guide](https://react.dev/learn), and [SQLite documentation](https://www.sqlite.org/lang.html) as references. Repeatedly building small features from memory is more useful than memorizing every syntax detail at once.
