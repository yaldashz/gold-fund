# Gold Fund Back Office — Backend (Django + DRF)

## Windows setup
```bat
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```
Edit `.env` (DB credentials, SECRET_KEY). Create the PostgreSQL database first:
`CREATE DATABASE goldfund;` (or set `USE_SQLITE=1` in `.env` for a quick local run).
```bat
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
python manage.py test
```
- Admin panel: http://localhost:8000/admin/ — create users here and assign a group:
  **Administrator**, **Data Entry Operator**, **Read-only User** (groups are created by `migrate`; superuser = Super Admin).
- API root: `/api/` — `auth/login/`, `auth/me/`, `auth/change-password/`, `dashboard/`, `customers/`
  (`?search=`, `POST` with optional `first_deposit`, `/{id}/transactions/`, `/{id}/export/`), `transactions/`
  (`?customer=&type=&date_from=&date_to=&search=&ordering=date`), `audit-logs/` (admins only).

## Rules enforced on the server
- Weight/amount/balances are computed with `Decimal` (8 places) in `funds/services.py`; client values are never trusted.
- Every add/edit/delete replays the customer's history in date order, rejects any negative balance, and writes an audit entry (with previous values) inside one DB transaction.
- Roles: read-only = GET; operator = GET + create; administrator/superuser = edit/delete. Transactions are read-only in Django Admin so balances cannot be bypassed.
- Excel export: RTL, formatted, sheet + workbook-structure protection (set `EXCEL_PROTECT_PASSWORD` for a password; protection only prevents accidental edits).

## Frontend (React + TypeScript + Vite + Tailwind)
```bat
cd frontend
npm install
npm run dev
```
Open http://localhost:5173 (the dev server proxies `/api` to Django on port 8000, so start the backend first). `npm run build` type-checks and builds to `frontend/dist`.

Screens: login, dashboard (stats + chart), customers (search, pagination), new-customer flow with optional first deposit and Excel download,
customer details (balances, deposit/withdrawal/gold-trade form with live weight and projected balance, history, edit, delete with confirmation),
transactions (filters, sort, pagination), audit log and user management (administrators only). Persian digits are accepted in all numeric inputs.

## In-app admin panel
`/users` (administrators) creates users, assigns a role, resets passwords and deactivates accounts via `/api/users/`.
Users are deactivated, never deleted, so the audit trail stays intact. Django Admin (`/admin/`) remains available for superusers.
