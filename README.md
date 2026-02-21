# Personal Finance Tracker

A full-stack **Personal Finance Tracker** built with **Node.js**, **Express**, and **PostgreSQL**. Users can track income, expenses, and investments; view a dashboard with charts; generate reports; and set budget goals by category.

---

## What This Project Does

- **User authentication**: Register, login, and manage profile (name, password).
- **Income & expense tracking**: Add, edit, and delete transactions with date, amount, and description. Each transaction can be linked to an **income source** or **expense category**.
- **Edge cases handled**:
  - **Negative amounts** (e.g. refunds) are allowed for expenses.
  - **Deleting a category**: Existing transactions are kept; their category/source reference is set to null so no data is lost.
  - **Decimal precision**: Amounts are stored as `DECIMAL(15,2)` and rounded to 2 decimal places in the API.
- **Dashboard**: Overview of current month’s income, expenses, and savings, plus a simple bar chart for the last 6 months.
- **Reports**: Monthly income vs expenses report with totals by source and by category.
- **Budgeting**: Set a budget per expense category per month and see spent vs limit with progress.

The frontend is minimal HTML/CSS/JS (no framework) to demonstrate backend functionality.

### Additional features (Day 3 & Part B)

- **Google OAuth**: Sign up / log in with Google. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `BASE_URL` (and optionally `FRONTEND_URL` for redirect).
- **Email notifications**: When viewing budgets, if SMTP is configured and a category is over budget, the app can send an email. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS` (and optionally `SMTP_FROM_EMAIL`).
- **Receipt upload**: Attach a receipt (image or PDF) to a transaction via `POST /api/transactions/:id/receipt` (multipart `receipt` file). Files are stored under `uploads/receipts/` and served at `/uploads/receipts/:filename`.
- **Multiple currencies**: Each transaction has a `currency` field (default `INR`). User profile has `preferred_currency` (PUT `/api/auth/profile`). Reports and lists include currency per transaction.
- **AI assistance via OpenRouter** (optional): With `OPENROUTER_API_KEY` set and an OpenRouter account:
  - **Suggest category**: `GET /api/openai/suggest-category?description=...` suggests an expense category for a description using the `openrouter/free` model by default.
  - **Financial tips**: `GET /api/openai/financial-tips` returns short tips based on current month summary using OpenRouter.
- **Bank statement import**: `POST /api/import/statement` with multipart `file` (CSV or PDF). Parses rows, detects duplicates (same date+amount+description), and optionally auto-categorizes expenses via OpenAI. Returns `totalRows`, `duplicates`, `imported`.
- **Anomaly detection**: `GET /api/anomalies` returns spending anomalies (categories where current month is ≥1.8× historical average) and unusually large single transactions.

---

## Tech Stack

| Layer      | Technology        |
|-----------|--------------------|
| Backend   | Node.js, Express 5 |
| Database  | PostgreSQL         |
| ORM       | Sequelize 6        |
| Auth      | JWT, bcryptjs      |
| Frontend  | Vanilla HTML/CSS/JS |

---

## Prerequisites

- **Node.js** (v18 or later recommended)
- **PostgreSQL** (v12 or later) installed and running

---

## Setup

### 1. Clone and install dependencies

```bash
cd finance-tracker
npm install
```

### 2. Create a PostgreSQL database

Create a database for the app, for example:

```sql
CREATE DATABASE finance_tracker;
```

(Use the same name in `.env` as `DB_NAME`.)

### 3. Environment variables

Copy the example env file and edit it with your database and secret:

```bash
cp .env.example .env
```

Edit `.env`:

- **DB_HOST**, **DB_PORT**, **DB_NAME**, **DB_USER**, **DB_PASSWORD** – your PostgreSQL connection details.
- **JWT_SECRET** – a long random string for signing JWTs (required in production).

Example:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=finance_tracker
DB_USER=postgres
DB_PASSWORD=your_password
JWT_SECRET=your-long-random-secret
```

### 4. Run the application

- **Development** (with auto-restart):

  ```bash
  npm run dev
  ```

- **Production**:

  ```bash
  npm start
  ```

The server runs at **http://localhost:3000** (or the port set in `PORT` in `.env`).

On startup, the app connects to PostgreSQL and runs **Sequelize `sync({ alter: true })`**, so tables are created or updated automatically. No separate migration step is required for initial setup.

---

## Project Structure

```
finance-tracker/
├── server.js              # Entry point; Express app, DB sync, route mounting
├── .env.example           # Example environment variables
├── package.json
├── public/                # Static frontend
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
└── src/
    ├── db/
    │   └── connect.js     # Sequelize instance (reads from .env)
    ├── config/
    │   └── passport.js    # Google OAuth strategy
    ├── models/            # Sequelize models and associations
    │   ├── index.js
    │   ├── User.js
    │   ├── IncomeSource.js
    │   ├── ExpenseCategory.js
    │   ├── Transaction.js
    │   └── Budget.js
    ├── middleware/
    │   ├── auth.js        # JWT auth middleware
    │   └── upload.js      # Multer receipt upload
    ├── services/
    │   ├── notificationService.js  # SendGrid budget emails
    │   └── openaiService.js       # AI category + tips (via OpenRouter)
    └── routes/
        ├── auth.js
        ├── incomeSources.js
        ├── expenseCategories.js
        ├── transactions.js
        ├── dashboard.js
        ├── reports.js
        ├── budgets.js
        ├── openai.js     # Suggest category, financial tips
        ├── import.js     # Bank statement CSV/PDF import
        └── anomalies.js  # Anomaly detection
```

---

## API Overview

All authenticated routes require header: `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST   | `/api/auth/register` | Register (email, password, optional name) |
| POST   | `/api/auth/login`    | Login (email, password) |
| GET    | `/api/auth/profile`  | Get current user profile |
| PUT    | `/api/auth/profile`  | Update name, password, or preferred_currency |
| GET    | `/api/income-sources` | List income sources |
| POST   | `/api/income-sources` | Create income source |
| PUT    | `/api/income-sources/:id` | Update |
| DELETE | `/api/income-sources/:id` | Delete |
| GET    | `/api/expense-categories` | List expense categories |
| POST   | `/api/expense-categories` | Create category |
| PUT    | `/api/expense-categories/:id` | Update |
| DELETE | `/api/expense-categories/:id` | Delete (transactions unlinked) |
| GET    | `/api/transactions`  | List (optional: type, from, to, categoryId, sourceId) |
| POST   | `/api/transactions`  | Create (type, amount, transaction_date, description, source/category ids) |
| GET    | `/api/transactions/:id` | Get one |
| PUT    | `/api/transactions/:id` | Update |
| DELETE | `/api/transactions/:id` | Delete |
| GET    | `/api/dashboard`     | Current month summary + last 6 months for chart |
| GET    | `/api/reports/monthly?year=&month=` | Monthly income vs expenses |
| GET    | `/api/budgets?year=&month=` | List budgets with spent/remaining |
| POST   | `/api/budgets`       | Set budget (expense_category_id, amount, month, year) |
| DELETE | `/api/budgets/:id`   | Remove budget |
| GET    | `/api/auth/google`   | Redirect to Google OAuth |
| GET    | `/api/auth/google/callback` | OAuth callback (redirects to frontend with `?token=`) |
| POST   | `/api/transactions/:id/receipt` | Upload receipt (multipart `receipt`) |
| GET    | `/api/openai/suggest-category?description=` | Suggest expense category (via OpenRouter) |
| GET    | `/api/openai/financial-tips`   | Get financial tips (via OpenRouter) |
| POST   | `/api/import/statement`       | Upload CSV/PDF bank statement |
| GET    | `/api/anomalies`     | Spending anomalies and large transactions |

---

## Quick Test

1. Open http://localhost:3000.
2. Register a new account.
3. Add a few income sources and expense categories under **Categories**.
4. Add income and expense **Transactions**.
5. Check **Dashboard** and **Reports**.
6. Set **Budgets** for a category and month, then view progress.

---

## License

ISC.
