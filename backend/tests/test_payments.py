import uuid
from decimal import Decimal

from app.core.security import create_access_token, hash_password
from app.models import (
    Category,
    Product,
    SellerProfile,
    SellerStatus,
    Setting,
    User,
    UserRole,
)


def _seed(db):
    defaults = [
        ("commission_percent", "5.00", "decimal", "Platform commission"),
        ("delivery_fee", "40.00", "decimal", "Delivery fee per seller"),
        ("points_per_100", "10", "int", "Points per 100 INR"),
        ("point_value", "1.00", "decimal", "INR per point"),
        ("points_redeem_cap_percent", "50", "int", "Max points cap"),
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


def test_payment_verify_token_validation_and_idempotency(client, db):
    _seed(db)
    buyer = _mk_user(db, UserRole.CUSTOMER)
    other = _mk_user(db, UserRole.CUSTOMER)
    seller_user = _mk_user(db, UserRole.SELLER)
    seller = SellerProfile(user_id=seller_user.id, business_name="Pay Shop", status=SellerStatus.APPROVED)
    cat = Category(name="Gadgets", slug="gadgets-pay", is_active=True)
    db.add_all([seller, cat])
    db.flush()

    prod = Product(seller_id=seller.id, category_id=cat.id, name="Smart Watch", price=Decimal("1000.00"), stock=5, is_active=True)
    db.add(prod)
    db.flush()

    client.post("/cart/items", json={"product_id": prod.id, "quantity": 1}, headers=_hdr(buyer))
    chk = client.post(
        "/checkout",
        json={"shipping_address": "50 FC Road, Pune", "payment_method": "card"},
        headers={**_hdr(buyer), "Idempotency-Key": f"pv-{uuid.uuid4().hex}"},
    )
    assert chk.status_code == 201
    order = chk.json()
    att = order["latest_payment_attempt"]
    assert order["status"] == "pending_payment"
    assert client.get("/wallet", headers=_hdr(buyer)).json()["points_balance"] == 0
    assert Decimal(client.get("/seller/payouts", headers=_hdr(seller_user)).json()["available_balance"]) == Decimal("0.00")

    # Wrong user cannot see or verify
    assert client.get(f"/payments/{att['id']}", headers=_hdr(other)).status_code == 404
    assert client.post(
        f"/payments/{att['id']}/verify",
        json={"verification_token": att["verification_token"]},
        headers=_hdr(other),
    ).status_code == 404

    # Invalid token rejected
    bad = client.post(
        f"/payments/{att['id']}/verify",
        json={"verification_token": "0" * 64},
        headers=_hdr(buyer),
    )
    assert bad.status_code == 400

    # Valid verify succeeds & settles points + seller wallet
    ok = client.post(
        f"/payments/{att['id']}/verify",
        json={"verification_token": att["verification_token"], "payment_reference": "CARD-9988"},
        headers=_hdr(buyer),
    )
    assert ok.status_code == 200
    assert ok.json()["status"] == "succeeded"
    assert ok.json()["payment_reference"] == "CARD-9988"

    # Idempotent replay does NOT double-credit wallet or points
    replay = client.post(
        f"/payments/{att['id']}/verify",
        json={"verification_token": att["verification_token"]},
        headers=_hdr(buyer),
    )
    assert replay.status_code == 200
    assert client.get("/wallet", headers=_hdr(buyer)).json()["points_balance"] == 100
    assert Decimal(client.get("/seller/payouts", headers=_hdr(seller_user)).json()["available_balance"]) == Decimal("950.00")

    # Cannot fail an already verified payment
    assert client.post(f"/payments/{att['id']}/fail", json={"reason": "late cancel"}, headers=_hdr(buyer)).status_code == 400


def test_payment_failure_restores_stock_and_refunds_points(client, db):
    _seed(db)
    buyer = _mk_user(db, UserRole.CUSTOMER)
    seller_user = _mk_user(db, UserRole.SELLER)
    seller = SellerProfile(user_id=seller_user.id, business_name="Pay Shop 2", status=SellerStatus.APPROVED)
    cat = Category(name="Audio", slug="audio-pay", is_active=True)
    db.add_all([seller, cat])
    db.flush()

    prod = Product(seller_id=seller.id, category_id=cat.id, name="Mic", price=Decimal("1000.00"), stock=5, is_active=True)
    db.add(prod)
    db.flush()

    # Order 1 paid -> gives buyer 100 points
    client.post("/cart/items", json={"product_id": prod.id, "quantity": 1}, headers=_hdr(buyer))
    c1 = client.post(
        "/checkout",
        json={"shipping_address": "101 Lake View, Bengaluru", "payment_method": "upi"},
        headers={**_hdr(buyer), "Idempotency-Key": f"pf1-{uuid.uuid4().hex}"},
    ).json()
    att1 = c1["latest_payment_attempt"]
    client.post(f"/payments/{att1['id']}/verify", json={"verification_token": att1["verification_token"]}, headers=_hdr(buyer))
    db.refresh(prod)
    assert prod.stock == 4
    assert client.get("/wallet", headers=_hdr(buyer)).json()["points_balance"] == 100

    # Order 2 redeems 80 points & decrements stock to 2, then payment FAILS
    client.post("/cart/items", json={"product_id": prod.id, "quantity": 2}, headers=_hdr(buyer))
    c2 = client.post(
        "/checkout",
        json={"shipping_address": "101 Lake View, Bengaluru", "payment_method": "upi", "redeem_points": 80},
        headers={**_hdr(buyer), "Idempotency-Key": f"pf2-{uuid.uuid4().hex}"},
    ).json()
    att2 = c2["latest_payment_attempt"]
    db.refresh(prod)
    assert prod.stock == 2
    assert client.get("/wallet", headers=_hdr(buyer)).json()["points_balance"] == 20

    fail_res = client.post(
        f"/payments/{att2['id']}/fail",
        json={"reason": "UPI pin timeout"},
        headers=_hdr(buyer),
    )
    assert fail_res.status_code == 200
    assert fail_res.json()["status"] == "failed"

    # Stock restored to 4 and 80 redeemed points refunded -> 100
    db.refresh(prod)
    assert prod.stock == 4
    assert client.get("/wallet", headers=_hdr(buyer)).json()["points_balance"] == 100
    assert client.get(f"/orders/{c2['id']}", headers=_hdr(buyer)).json()["status"] == "cancelled"

    # Cannot verify a failed attempt
    assert client.post(
        f"/payments/{att2['id']}/verify",
        json={"verification_token": att2["verification_token"]},
        headers=_hdr(buyer),
    ).status_code == 400
