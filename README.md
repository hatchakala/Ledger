# Ledger

A personal expense and budget tracker with a React dashboard, a FastAPI backend, and a SQLite database. Record expenses, organize them into categories, set recurring monthly limits, and review spending over any date range.

## Run locally

Install Python 3.11 or newer and Node.js 22.12 or newer. Run these commands from the repository root.

### 1. Start the API

On macOS or Linux

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements-dev.txt
python -m uvicorn backend.main:app --reload --port 8000
```

On Windows PowerShell, use `py -m venv .venv` and `.venv\Scripts\Activate.ps1` for the first two commands. Then run the remaining commands in the same terminal.

The API runs at [http://127.0.0.1:8000](http://127.0.0.1:8000). Interactive API documentation is at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

### 2. Start the dashboard

Open a second terminal in the repository root.

```bash
cd frontend
npm ci
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Vite forwards requests beginning with `/api` to the API on port 8000. Set `API_TARGET` when starting Vite if your API runs elsewhere.

### 3. Track your first expense

1. Select **Budgets**, then **Add category**. Enter a name and monthly limit.
2. Select **Add expense**. Enter a description, amount, date, and category.
3. Review the overview or open **Transactions** to search, filter, edit, or delete entries.
4. Use the time period controls to choose a month, a year, or exact start and end dates. Select **Apply dates** after editing a custom range. The overview shows monthly totals and savings insights based on your recorded expenses.
5. Change the display currency in workspace preferences. This changes the symbol and formatting only.

Savings insights run locally using spending totals, repeated descriptions, and budget limits. They require no AI service or API key. Partial months use a daily share of the monthly budget.

The database is created at `backend/expenses.db`. It persists across restarts and is excluded from Git. Back it up regularly. If your earlier version created `expenses.db` elsewhere, stop the app, back up the file, and copy it to `backend/expenses.db` before starting this version. The original table names and columns are retained. Category limits apply to every month and changes to a limit affect historical views.

This is a local, single-person application. It has no user accounts or hosted deployment configuration. The Vite proxy is for local development and preview. Do not expose the API or database publicly. For a shared deployment, plan user accounts, data ownership, migrations, hosting, and backups first.

## Project map

| Location | Responsibility |
| --- | --- |
| `backend/models.py` | Database tables |
| `backend/database.py` | Database connection and sessions |
| `backend/schemas.py` | Input validation and response shapes |
| `backend/main.py` | HTTP routes and monthly calculations |
| `frontend/src/main.jsx` | React screens, state, and forms |
| `frontend/src/api.js` | HTTP requests to the backend |
| `frontend/src/icons.jsx` | Reusable SVG icons |
| `frontend/src/styles.css` | Responsive layout and visual styles |
| `frontend/vite.config.js` | Local frontend server and API proxy |
| `tests/test_api.py` | API behavior tests using an isolated database |

## Verify changes

From the root with the Python environment activated

```bash
python -m pytest -q
cd frontend
npm run build
```

Tests use an in-memory database. The build produces static files in `frontend/dist`. The local Vite preview can forward API requests while the backend is running.

## Build the macOS desktop app

On macOS, activate the Python environment described above, then run

```bash
./scripts/build-macos.sh
```

Open `dist/Ledger.app` by double-clicking it. The app starts and stops its local server automatically. Its database lives in `~/Library/Application Support/Ledger/expenses.db` and remains after quitting. To use an existing database, quit Ledger and copy your backed-up `expenses.db` to that location before opening the app. The initial categories are Food, Clothes, Gas, and Miscellaneous.

The build runs on the Mac architecture used to build it. The app is intended for personal local use. To rebuild, run the script again after editing source files.

## Troubleshooting

- **Cannot reach the API:** Check that the backend terminal is running and that `API_TARGET` points to the correct port.
- **Port already in use:** Stop the other process or choose a different port. If you change the API port, set `API_TARGET` for Vite too.
- **No transactions shown:** Check the selected month and category filters.
- **Category cannot be deleted:** Move or delete its expenses first.
- **Database changes:** Table creation does not migrate existing schemas. Back up your database before changing models and learn a migration tool such as Alembic when schema changes are needed.
