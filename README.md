# BuyBright

BuyBright is a production-grade multi-seller e-commerce marketplace platform featuring a FastAPI backend (PostgreSQL 16, Redis 7, SQLAlchemy 2.0, Alembic) and a React 19 + TypeScript + Vite storefront.

## Tech Stack
- **Backend Framework:** FastAPI (Python 3.12)
- **Database & ORM:** PostgreSQL 16 with SQLAlchemy 2.0 (sync, psycopg2-binary)
- **Migrations:** Alembic
- **Caching & Sessions:** Redis 7
- **Settings & Validation:** Pydantic Settings
- **Containerization:** Docker Compose
- **Frontend:** React 19 + TypeScript 5.7 + Vite 6 + Bootstrap 5.3 / SCSS + React Router 7

## Key Features
- **Multi-Seller Marketplace:** Verified seller onboarding, seller catalog & inventory management, atomic stock validation (`with_for_update()`), and multi-seller order splitting.
- **Dynamic Commission & Delivery Rules:** Configurable commission rates and flat per-seller delivery fees tracked transparently per order item.
- **Customer Loyalty & Wallet Ledger:** Automatic loyalty point earnings on paid orders, subtotal-capped redemption at checkout, and double-entry style financial transaction ledger.
- **Seller Payouts & Approvals:** Seller payout withdrawal requests with automatic overdraft checks (`ck_wallet_cash_non_negative`) and admin review/approval/rejection workflows with instant refund.
- **Administrative Control Panel:** Real-time platform KPI dashboard, live Chart.js GMV & commission graphs, seller approvals, and runtime database configuration editor.

## Project Structure
```text
buybright/
├── .env.example              # Sample environment variables
├── .env                      # Local secret environment variables (never committed)
├── .gitignore                # Git ignore rules
├── .gitattributes            # Line ending configurations (LF enforcement)
├── CLAUDE.md                 # Project guidelines and business rules
├── docker-compose.yml        # Docker service orchestration (db, redis, backend)
├── README.md                 # Project documentation
├── docs/                     # Additional project documentation
├── backend/
│   ├── Dockerfile            # Container build recipe for Python backend
│   ├── requirements.txt      # Production Python dependencies
│   ├── requirements-dev.txt  # Development/testing dependencies
│   ├── tests/                # Automated tests (Pytest)
│   └── app/
│       ├── main.py           # FastAPI entrypoint and /health route
│       ├── deps.py           # Shared FastAPI dependencies
│       ├── core/             # Core configurations (config, database, redis)
│       ├── models/           # SQLAlchemy database models
│       ├── schemas/          # Pydantic schemas for request/response validation
│       ├── routers/          # API endpoint routes (Customer, Seller, Admin, Wallet)
│       └── services/         # Core business logic
└── frontend/
    ├── src/
    │   ├── components/       # Reusable UI components & layouts
    │   ├── context/          # React contexts (Auth, Cart, Wishlist, Toast)
    │   ├── pages/            # Storefront, Seller, and Admin views
    │   ├── routes/           # React Router route tree
    │   └── services/         # Typed API clients (catalog, cart/order, seller/admin)
    ├── package.json
    └── vite.config.js
```

## Getting Started

### 1. Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running.
- [Node.js 20+](https://nodejs.org/) installed.
- Windows CMD, PowerShell, or bash.

### 2. Environment Configuration
Ensure your `.env` file exists at the root and contains valid configuration values (see `.env.example`).

### 3. Running with Docker Compose (Backend)
Start all services (PostgreSQL, Redis, and FastAPI Backend):
```cmd
docker compose up --build
```
- **Interactive Swagger Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Alternative ReDoc:** [http://localhost:8000/redoc](http://localhost:8000/redoc)
- **Service Health Check:** [http://localhost:8000/health](http://localhost:8000/health)

### 4. Running the Frontend
```cmd
cd frontend
npm install
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### 5. Demo Logins & Seed Scripts
See [LOGIN_CREDENTIALS.md](./LOGIN_CREDENTIALS.md) for all local **Customer**, **Seller**, and **Admin** login credentials, portal routes, coupon codes, and database seed commands.

## Author
Designed and developed entirely by **Aaditya Vishwakarma**.

