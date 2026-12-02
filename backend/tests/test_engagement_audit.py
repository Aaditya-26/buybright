import uuid
from decimal import Decimal

from app.core.security import create_access_token, hash_password
from app.models import Category, SellerProfile, SellerStatus, Setting, User, UserRole


def _seed(db):
    defaults = [
        ("commission_percent", "5.00", "decimal", "Commission"),
        ("delivery_fee", "40.00", "decimal", "Delivery fee"),
        ("points_per_100", "1", "int", "Points"),
        ("point_value", "1.00", "decimal", "Point value"),
        ("points_redeem_cap_percent", "20", "int", "Cap"),
    ]
    for k, v, vt, d in defaults:
        if not db.get(Setting, k):
            db.add(Setting(key=k, value=v, value_type=vt, description=d))
    db.flush()


def _mk_user(db, role: UserRole):
    u = User(
        full_name=f"{role.value}_{uuid.uuid4().hex[:6]}",
        email=f"{role.value}_{uuid.uuid4().hex[:8]}@test.com",
        password_hash=hash_password("Pass1234!"),
        role=role,
        is_active=True,
    )
    db.add(u)
    db.flush()
    return u


def _hdr(user: User):
    return {"Authorization": f"Bearer {create_access_token(str(user.id))}"}


def test_price_history_alerts_and_reviews(client, db):
    _seed(db)
    buyer = _mk_user(db, UserRole.CUSTOMER)
    seller_user = _mk_user(db, UserRole.SELLER)
    seller = SellerProfile(user_id=seller_user.id, business_name="Price Co", status=SellerStatus.APPROVED)
    cat = Category(name="Audio", slug=f"audio-{uuid.uuid4().hex[:6]}", is_active=True)
    db.add_all([seller, cat])
    db.flush()

    # Create product -> records initial PriceHistory and StockMovement
    pr = client.post(
        "/seller/products",
        json={"category_id": cat.id, "name": "Studio Headset", "price": "1500.00", "stock": 10},
        headers=_hdr(seller_user),
    )
    assert pr.status_code == 201
    prod_id = pr.json()["id"]

    # Buyer creates a price alert at 1300.00
    al = client.post(
        "/price-alerts",
        json={"product_id": prod_id, "target_price": "1300.00"},
        headers=_hdr(buyer),
    )
    assert al.status_code == 201
    assert Decimal(al.json()["target_price"]) == Decimal("1300.00")

    # Seller drops price to 1200.00 -> records PriceHistory & triggers PriceAlert
    upd = client.patch(
        f"/seller/products/{prod_id}",
        json={"price": "1200.00", "stock": 15},
        headers=_hdr(seller_user),
    )
    assert upd.status_code == 200

    hist = client.get(f"/products/{prod_id}/price-history").json()
    assert len(hist) == 2
    assert Decimal(hist[0]["new_price"]) == Decimal("1500.00")
    assert Decimal(hist[1]["old_price"]) == Decimal("1500.00")
    assert Decimal(hist[1]["new_price"]) == Decimal("1200.00")

    alerts = client.get("/price-alerts", headers=_hdr(buyer)).json()
    assert len(alerts) == 1
    assert alerts[0]["last_triggered_at"] is not None

    # Buyer buys & verifies payment -> verified review
    client.post("/cart/items", json={"product_id": prod_id, "quantity": 1}, headers=_hdr(buyer))
    chk = client.post(
        "/checkout",
        json={"shipping_address": "10 Main Rd, Pune", "payment_method": "upi"},
        headers={**_hdr(buyer), "Idempotency-Key": f"rev-{uuid.uuid4().hex}"},
    ).json()
    att = chk["latest_payment_attempt"]
    client.post(f"/payments/{att['id']}/verify", json={"verification_token": att["verification_token"]}, headers=_hdr(buyer))

    rev = client.post(
        f"/products/{prod_id}/reviews",
        json={"rating": 5, "title": "Crisp sound", "comment": "Works really cleanly and delivered on time."},
        headers=_hdr(buyer),
    )
    assert rev.status_code == 201
    assert rev.json()["is_verified_purchase"] is True

    summary = client.get(f"/products/{prod_id}/reviews").json()
    assert summary["review_count"] == 1
    assert Decimal(summary["average_rating"]) == Decimal("5.0")

    # Delete price alert cleanly
    assert client.delete(f"/price-alerts/{prod_id}", headers=_hdr(buyer)).status_code == 204
    assert client.get("/price-alerts", headers=_hdr(buyer)).json() == []


def test_stock_movements_and_admin_audit_logs(client, db):
    _seed(db)
    admin = _mk_user(db, UserRole.ADMIN)
    seller_user = _mk_user(db, UserRole.SELLER)
    seller = SellerProfile(user_id=seller_user.id, business_name="Audit Shop", status=SellerStatus.PENDING)
    cat = Category(name="Tools", slug=f"tools-{uuid.uuid4().hex[:6]}", is_active=True)
    db.add_all([seller, cat])
    db.flush()

    # Admin approves seller & updates setting -> creates audit logs
    assert client.post(f"/admin/sellers/{seller.id}/approve", headers=_hdr(admin)).status_code == 200
    assert client.put("/admin/settings/commission_percent", json={"value": "6.00"}, headers=_hdr(admin)).status_code == 200

    logs = client.get("/admin/audit-logs", headers=_hdr(admin)).json()
    actions = {l["action"] for l in logs}
    assert "seller_approved" in actions
    assert "setting_updated" in actions

    # Stock movements trace initial -> adjustment
    pr = client.post(
        "/seller/products",
        json={"category_id": cat.id, "name": "Multimeter", "price": "800.00", "stock": 5},
        headers=_hdr(seller_user),
    ).json()
    client.patch(f"/seller/products/{pr['id']}", json={"stock": 12}, headers=_hdr(seller_user))

    seller_moves = client.get("/seller/stock-movements", headers=_hdr(seller_user)).json()
    assert len(seller_moves) == 2
    assert seller_moves[0]["movement_type"] == "seller_adjustment"
    assert seller_moves[0]["delta"] == 7
    assert seller_moves[0]["stock_after"] == 12
    assert seller_moves[1]["movement_type"] == "initial_stock"

    admin_moves = client.get("/admin/stock-movements", headers=_hdr(admin)).json()
    assert any(m["product_id"] == pr["id"] for m in admin_moves)
