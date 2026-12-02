import uuid
from decimal import Decimal

from app.core.security import create_access_token, hash_password
from app.models import (Category, Product, SellerProfile, SellerStatus,
                        Setting, User, UserRole)


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token(user.id)
    return {"Authorization": f"Bearer {token}"}


def _create_user(db, role: UserRole = UserRole.CUSTOMER) -> User:
    u = User(
        email=f"u_{uuid.uuid4().hex[:8]}@buybright.com",
        password_hash=hash_password("Passw0rd!x"),
        full_name="Test Account",
        role=role,
        is_active=True,
    )
    db.add(u)
    db.flush()
    return u


def _seed_settings(db) -> None:
    defaults = [
        ("commission_percent", "5.00", "decimal"),
        ("delivery_fee", "40.00", "decimal"),
        ("points_per_100", "1", "int"),
    ]
    for k, v, t in defaults:
        if db.get(Setting, k) is None:
            db.add(Setting(key=k, value=v, value_type=t, description=k))
    db.flush()


def _create_seller_with_product(db, business_name: str, prod_name: str, price: str, stock: int) -> tuple[SellerProfile, Product]:
    seller_user = _create_user(db, UserRole.SELLER)
    seller = SellerProfile(
        user_id=seller_user.id,
        business_name=business_name,
        status=SellerStatus.APPROVED,
    )
    db.add(seller)
    db.flush()

    cat = db.query(Category).filter_by(slug="electronics").first()
    if not cat:
        cat = Category(name="Electronics", slug="electronics", is_active=True)
        db.add(cat)
        db.flush()

    prod = Product(
        seller_id=seller.id,
        category_id=cat.id,
        name=prod_name,
        price=Decimal(price),
        stock=stock,
        is_active=True,
    )
    db.add(prod)
    db.flush()
    return seller, prod


def test_cart_requires_customer_role(client, db):
    seller_user = _create_user(db, UserRole.SELLER)
    assert client.get("/cart").status_code == 401
    assert client.get("/cart", headers=_auth_header(seller_user)).status_code == 403


def test_cart_crud_and_server_recalculation(client, db):
    _seed_settings(db)
    cust = _create_user(db, UserRole.CUSTOMER)
    headers = _auth_header(cust)
    _, p1 = _create_seller_with_product(db, "Seller A", "Mouse", "500.00", stock=3)
    _, p2 = _create_seller_with_product(db, "Seller B", "Keyboard", "1200.00", stock=5)

    # Add p1 x2 -> 1 seller -> delivery 40.00
    r1 = client.post("/cart/items", json={"product_id": p1.id, "quantity": 2}, headers=headers)
    assert r1.status_code == 201
    b1 = r1.json()
    assert b1["subtotal"] == "1000.00"
    assert b1["delivery_fee_total"] == "40.00"
    assert b1["total_amount"] == "1040.00"

    # Exceeding stock rejected
    r_over = client.post("/cart/items", json={"product_id": p1.id, "quantity": 2}, headers=headers)
    assert r_over.status_code == 400

    # Add p2 x1 -> 2 distinct sellers -> delivery 80.00
    r2 = client.post("/cart/items", json={"product_id": p2.id, "quantity": 1}, headers=headers)
    assert r2.status_code == 201
    b2 = r2.json()
    assert b2["seller_count"] == 2
    assert b2["subtotal"] == "2200.00"
    assert b2["delivery_fee_total"] == "80.00"
    assert b2["total_amount"] == "2280.00"

    # Patch p1 to 1
    r_patch = client.patch(f"/cart/items/{p1.id}", json={"quantity": 1}, headers=headers)
    assert r_patch.status_code == 200
    assert r_patch.json()["subtotal"] == "1700.00"

    # Delete p2 -> back to 1 seller
    r_del = client.delete(f"/cart/items/{p2.id}", headers=headers)
    assert r_del.status_code == 200
    assert r_del.json()["seller_count"] == 1
    assert r_del.json()["delivery_fee_total"] == "40.00"


def test_checkout_multi_seller_snapshots_atomic_stock_and_idempotency(client, db):
    _seed_settings(db)
    cust = _create_user(db, UserRole.CUSTOMER)
    headers = _auth_header(cust)
    _, p1 = _create_seller_with_product(db, "Seller One", "Headphones", "1000.00", stock=5)
    _, p2 = _create_seller_with_product(db, "Seller Two", "Lamp", "600.00", stock=4)

    client.post("/cart/items", json={"product_id": p1.id, "quantity": 2}, headers=headers)
    client.post("/cart/items", json={"product_id": p2.id, "quantity": 1}, headers=headers)

    idem_key = f"chk-{uuid.uuid4().hex}"
    res = client.post(
        "/checkout",
        json={"shipping_address": "123 MG Road, Pune 411001", "payment_method": "upi"},
        headers={**headers, "Idempotency-Key": idem_key},
    )
    assert res.status_code == 201
    order = res.json()
    assert order["status"] == "pending_payment"
    assert order["payment_status"] == "pending"
    attempt = order["latest_payment_attempt"]
    assert attempt is not None
    assert attempt["status"] == "initiated"

    # Verify payment via server verification endpoint
    v_res = client.post(
        f"/payments/{attempt['id']}/verify",
        json={"verification_token": attempt["verification_token"], "payment_reference": "UPI-TXN-12345"},
        headers=headers,
    )
    assert v_res.status_code == 200
    assert v_res.json()["status"] == "succeeded"

    order = client.get(f"/orders/{order['id']}", headers=headers).json()
    assert order["status"] == "paid"
    assert order["payment_status"] == "paid"
    assert order["subtotal"] == "2600.00"
    assert order["delivery_fee_total"] == "80.00"
    assert order["total_amount"] == "2680.00"
    assert order["points_earned"] == 26
    assert len(order["seller_orders"]) == 2

    # Check commission snapshot (5% of 2000 = 100.00, 5% of 600 = 30.00)
    subtotals = {so["subtotal"]: so for so in order["seller_orders"]}
    assert subtotals["2000.00"]["commission_amount"] == "100.00"
    assert subtotals["2000.00"]["seller_earnings"] == "1900.00"
    assert subtotals["600.00"]["commission_amount"] == "30.00"
    assert subtotals["600.00"]["seller_earnings"] == "570.00"

    # Stock decremented
    db.refresh(p1)
    db.refresh(p2)
    assert p1.stock == 3
    assert p2.stock == 3

    # Cart cleared
    assert client.get("/cart", headers=headers).json()["items"] == []

    # Idempotent replay returns exact same order and does NOT decrement stock again
    replay = client.post(
        "/checkout",
        json={"shipping_address": "123 MG Road, Pune 411001", "payment_method": "upi"},
        headers={**headers, "Idempotency-Key": idem_key},
    )
    assert replay.status_code == 201
    assert replay.json()["id"] == order["id"]
    db.refresh(p1)
    assert p1.stock == 3


def test_checkout_insufficient_stock_and_order_ownership(client, db):
    _seed_settings(db)
    c1 = _create_user(db, UserRole.CUSTOMER)
    c2 = _create_user(db, UserRole.CUSTOMER)
    _, prod = _create_seller_with_product(db, "Seller X", "Kettle", "1000.00", stock=2)

    client.post("/cart/items", json={"product_id": prod.id, "quantity": 2}, headers=_auth_header(c1))
    # Simulate another buyer reducing stock before c1 checks out
    prod.stock = 1
    db.flush()

    fail = client.post(
        "/checkout",
        json={"shipping_address": "45 Park Street, Kolkata", "payment_method": "cod"},
        headers={**_auth_header(c1), "Idempotency-Key": f"fail-{uuid.uuid4().hex}"},
    )
    assert fail.status_code == 400
    assert prod.stock == 1

    # Reduce cart qty to 1 and checkout with COD
    client.patch(f"/cart/items/{prod.id}", json={"quantity": 1}, headers=_auth_header(c1))
    ok = client.post(
        "/checkout",
        json={"shipping_address": "45 Park Street, Kolkata", "payment_method": "cod"},
        headers={**_auth_header(c1), "Idempotency-Key": f"cod-{uuid.uuid4().hex}"},
    )
    assert ok.status_code == 201
    assert ok.json()["status"] == "pending_payment"
    order_id = ok.json()["id"]

    # Ownership check: c1 can read it, c2 gets 404
    assert client.get(f"/orders/{order_id}", headers=_auth_header(c1)).status_code == 200
    assert client.get(f"/orders/{order_id}", headers=_auth_header(c2)).status_code == 404
    assert client.get("/orders", headers=_auth_header(c2)).json() == []
