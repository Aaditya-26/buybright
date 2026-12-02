# BuyBright Login Credentials & Portal Guide

All accounts below are seeded in the local PostgreSQL database (`users` table) for testing **Customer**, **Seller**, and **Admin** flows on `http://localhost:5173/login` (and Swagger UI `http://localhost:8000/docs`).

> **Note:** Do not use these development credentials in a public production deployment.

---

## 1. Local Demo Accounts

| Role | Email | Password | Name / Business | Primary Portal Routes |
| --- | --- | --- | --- | --- |
| **Customer** | `customer@buybright.com` | `CustomerPass123!` | BuyBright Demo Customer | `/`, `/shop`, `/cart`, `/checkout`, `/payment`, `/profile`, `/wallet`, `/tickets` |
| **Seller 1** | `seller1@buybright.com` | `SellerPass123!` | Northstar Goods Co. (Approved) | `/seller/products`, `/seller/orders`, `/seller/earnings` |
| **Seller 2** | `seller2@buybright.com` | `SellerPass123!` | Metro Supply House (Approved) | `/seller/products`, `/seller/orders`, `/seller/earnings` |
| **Seller 3** | `seller3@buybright.com` | `SellerPass123!` | Everyday Essentials Retail (Approved) | `/seller/products`, `/seller/orders`, `/seller/earnings` |
| **Admin** | `buybright@admin.com` | `admin@buybright` | Platform Admin | `/admin/dashboard`, `/admin/sellers`, `/admin/payouts`, `/admin/tickets`, `/admin/settings` |

---

## 2. Creating a New Account

### New Customer Account (UI or API)
- Open `http://localhost:5173/register` (public registration always creates a `customer` account).

### New Seller Account
1. Register or sign in as a `customer` (`http://localhost:5173/register`).
2. Visit `http://localhost:5173/seller/products` and submit the **Apply to Become a Seller** form.
3. Sign in as **Admin** (`http://localhost:5173/admin/sellers`) and click **Approve Seller** (after approval, sign out and sign back in so the user loads with the `seller` role).

### New Admin Account (CLI Only)
Public registration cannot assign admin roles. Run the interactive CLI script inside the backend container:

```cmd
docker compose exec backend python -m scripts.create_admin
```

---

## 3. Seeded Promo Coupons (Checkout)

| Coupon Code | Discount Rule | Minimum Subtotal |
| --- | --- | --- |
| `BUYBRIGHT50` | Flat INR 50 off | INR 500.00 |
| `WELCOME10` | 10% off (up to INR 200) | INR 300.00 |

---

## 4. Database Seed Commands (Fresh Setup)

```cmd
docker compose exec backend alembic upgrade head
docker compose exec backend python -m scripts.seed_settings
docker compose exec backend python -m scripts.seed_catalog
docker compose exec backend python -m scripts.seed_plans
docker compose exec backend python -m scripts.create_admin
```
