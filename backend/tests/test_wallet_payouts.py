import uuid
from decimal import Decimal

from app.core.security import create_access_token, hash_password
from app.models import (Category, Product, SellerProfile, SellerStatus,
                        Setting, User, UserRole)


def _auth(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id)}"}


def _make_user(db, role: UserRole = UserRole.CUSTOMER) -> User:
    u = User(
        email=f"wp_{uuid.uuid4().hex[:8]}@buybright.com",
        password_hash=hash_password("Passw0rd!x"),
        full_name="Test User",
        role=role,
        is_active=True,
    )
    db.add(u)
    db.flush()
    return u


def _seed_settings(db) -> None:
    for k, v, t in [
        ("commission_percent", "10.00", "decimal"),
        ("delivery_fee", "40.00", "decimal"),
        ("points_per_100", "10", "int"),
        ("point_value", "1.00", "decimal"),
        ("points_redeem_cap_percent", "20", "int"),
    ]:
        if db.get(Setting, k) is None:
            db.add(Setting(key=k, value=v, value_type=t, description=k))
    db.flush()


def test_wallet_points_earn_and_redeem_cap_at_checkout(client, db):
    _seed_settings(db)
    buyer = _make_user(db, UserRole.CUSTOMER)
    seller_user = _make_user(db, UserRole.SELLER)
    seller = SellerProfile(user_id=seller_user.id, business_name="Wallet Shop", status=SellerStatus.APPROVED)
    cat = Category(name="Electronics", slug="electronics", is_active=True)
    db.add_all([seller, cat])
    db.flush()

    prod = Product(
        seller_id=seller.id,
        category_id=cat.id,
        name="Speaker",
        price=Decimal("1000.00"),
        stock=20,
        is_active=True,
    )
    db.add(prod)
    db.flush()

    # Order 1: subtotal 1000.00 -> earns (1000 // 100) * 10 = 100 points
    client.post("/cart/items", json={"product_id": prod.id, "quantity": 1}, headers=_auth(buyer))
    r1 = client.post(
        "/checkout",
        json={"shipping_address": "101 Main Rd, Pune", "payment_method": "upi"},
        headers={**_auth(buyer), "Idempotency-Key": f"w1-{uuid.uuid4().hex}"},
    )
    assert r1.status_code == 201
    att1 = r1.json()["latest_payment_attempt"]
    assert client.post(
        f"/payments/{att1['id']}/verify",
        json={"verification_token": att1["verification_token"]},
        headers=_auth(buyer),
    ).status_code == 200
    assert r1.json()["points_earned"] == 100

    w1 = client.get("/wallet", headers=_auth(buyer)).json()
    assert w1["points_balance"] == 100
    assert w1["transactions"][0]["tx_type"] == "points_earned"

    # Order 2: subtotal 500? No, 1000.00 -> 20% cap = max 200 INR discount.
    # Try redeeming 250 points (insufficient) -> 400
    client.post("/cart/items", json={"product_id": prod.id, "quantity": 1}, headers=_auth(buyer))
    r_insuff = client.post(
        "/checkout",
        json={"shipping_address": "101 Main Rd, Pune", "payment_method": "upi", "redeem_points": 250},
        headers={**_auth(buyer), "Idempotency-Key": f"w2-fail-{uuid.uuid4().hex}"},
    )
    assert r_insuff.status_code == 400

    # Redeem 100 points (within 20% cap of 200 INR): total = 1000 + 40 - 100 = 940.00
    # Net subtotal = 900.00 -> earns 90 points -> final balance = 100 - 100 + 90 = 90
    r2 = client.post(
        "/checkout",
        json={"shipping_address": "101 Main Rd, Pune", "payment_method": "upi", "redeem_points": 100},
        headers={**_auth(buyer), "Idempotency-Key": f"w2-ok-{uuid.uuid4().hex}"},
    )
    assert r2.status_code == 201
    o2 = r2.json()
    att2 = o2["latest_payment_attempt"]
    assert client.post(
        f"/payments/{att2['id']}/verify",
        json={"verification_token": att2["verification_token"]},
        headers=_auth(buyer),
    ).status_code == 200
    assert o2["points_redeemed"] == 100
    assert Decimal(o2["points_discount"]) == Decimal("100.00")
    assert Decimal(o2["total_amount"]) == Decimal("940.00")
    assert o2["points_earned"] == 90

    w2 = client.get("/wallet", headers=_auth(buyer)).json()
    assert w2["points_balance"] == 90


def test_seller_payout_request_approve_and_reject_refund(client, db):
    _seed_settings(db)
    admin = _make_user(db, UserRole.ADMIN)
    buyer = _make_user(db, UserRole.CUSTOMER)
    seller_user = _make_user(db, UserRole.SELLER)
    seller = SellerProfile(user_id=seller_user.id, business_name="Payout Shop", status=SellerStatus.APPROVED)
    cat = Category(name="Books", slug="books", is_active=True)
    db.add_all([seller, cat])
    db.flush()

    prod = Product(
        seller_id=seller.id,
        category_id=cat.id,
        name="Notebook",
        price=Decimal("1000.00"),
        stock=10,
        is_active=True,
    )
    db.add(prod)
    db.flush()

    # Buyer buys 1 -> 10% commission = 100.00 -> seller earns 900.00
    client.post("/cart/items", json={"product_id": prod.id, "quantity": 1}, headers=_auth(buyer))
    chk = client.post(
        "/checkout",
        json={"shipping_address": "22 MG Road, Mumbai", "payment_method": "upi"},
        headers={**_auth(buyer), "Idempotency-Key": f"pay-{uuid.uuid4().hex}"},
    )
    assert chk.status_code == 201
    att_chk = chk.json()["latest_payment_attempt"]
    assert client.post(
        f"/payments/{att_chk['id']}/verify",
        json={"verification_token": att_chk["verification_token"]},
        headers=_auth(buyer),
    ).status_code == 200

    s_pay = client.get("/seller/payouts", headers=_auth(seller_user)).json()
    assert Decimal(s_pay["available_balance"]) == Decimal("900.00")

    # Overdraw rejected
    assert client.post("/seller/payouts", json={"amount": "1000.00"}, headers=_auth(seller_user)).status_code == 400

    # Request 400.00 -> balance drops to 500.00
    p1 = client.post("/seller/payouts", json={"amount": "400.00", "notes": "Bank NEFT"}, headers=_auth(seller_user))
    assert p1.status_code == 201
    p1_id = p1.json()["id"]
    assert Decimal(client.get("/seller/payouts", headers=_auth(seller_user)).json()["available_balance"]) == Decimal("500.00")

    # Admin approves p1
    app_res = client.post(f"/admin/payouts/{p1_id}/approve", headers=_auth(admin))
    assert app_res.status_code == 200
    assert app_res.json()["status"] == "approved"

    # Seller requests 300.00 -> balance drops to 200.00 -> Admin rejects -> refunded back to 500.00
    p2 = client.post("/seller/payouts", json={"amount": "300.00"}, headers=_auth(seller_user))
    assert p2.status_code == 201
    p2_id = p2.json()["id"]
    rej_res = client.post(f"/admin/payouts/{p2_id}/reject", headers=_auth(admin))
    assert rej_res.status_code == 200
    assert rej_res.json()["status"] == "rejected"
    assert Decimal(client.get("/seller/payouts", headers=_auth(seller_user)).json()["available_balance"]) == Decimal("500.00")
