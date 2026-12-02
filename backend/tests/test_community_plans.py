import uuid
from decimal import Decimal

from app.core.security import create_access_token, hash_password
from app.models import (
    Category,
    Coupon,
    PrimePlan,
    Product,
    SellerPlan,
    SellerProfile,
    SellerStatus,
    Setting,
    User,
    UserRole,
)


def _seed_defaults(db):
    for k, v, vt, d in [
        ("commission_percent", "5.00", "decimal", "Commission"),
        ("delivery_fee", "40.00", "decimal", "Delivery fee"),
        ("points_per_100", "10", "int", "Points"),
        ("point_value", "1.00", "decimal", "Point value"),
        ("points_redeem_cap_percent", "20", "int", "Cap"),
    ]:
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


def test_wishlist_crud_and_support_tickets_workflow(client, db):
    _seed_defaults(db)
    admin = _mk_user(db, UserRole.ADMIN)
    buyer = _mk_user(db, UserRole.CUSTOMER)
    seller_user = _mk_user(db, UserRole.SELLER)
    seller = SellerProfile(user_id=seller_user.id, business_name="Wish Shop", status=SellerStatus.APPROVED)
    cat = Category(name="Home", slug=f"home-{uuid.uuid4().hex[:6]}", is_active=True)
    db.add_all([seller, cat])
    db.flush()

    prod = Product(seller_id=seller.id, category_id=cat.id, name="Desk Lamp", price=Decimal("650.00"), stock=8, is_active=True)
    db.add(prod)
    db.flush()

    # Wishlist add / list / delete
    w1 = client.post("/wishlist", json={"product_id": prod.id}, headers=_hdr(buyer))
    assert w1.status_code == 201
    assert len(client.get("/wishlist", headers=_hdr(buyer)).json()) == 1
    assert client.delete(f"/wishlist/{prod.id}", headers=_hdr(buyer)).status_code == 204
    assert client.get("/wishlist", headers=_hdr(buyer)).json() == []

    # Support ticket: guest creation + logged-in customer creation + admin reply/status
    guest_tkt = client.post(
        "/tickets",
        json={
            "requester_name": "Guest Shopper",
            "requester_email": "guest@example.com",
            "category": "Shipping",
            "subject": "Delivery pin check",
            "message": "Do you ship to 411001 within 48 hours?",
        },
    )
    assert guest_tkt.status_code == 201
    assert guest_tkt.json()["ticket_number"].startswith("BB-TKT-")

    cust_tkt = client.post(
        "/tickets",
        json={
            "requester_name": buyer.full_name,
            "requester_email": buyer.email,
            "category": "Order Issue",
            "subject": "Invoice question",
            "message": "Need help downloading my invoice copy.",
        },
        headers=_hdr(buyer),
    )
    assert cust_tkt.status_code == 201
    tid = cust_tkt.json()["id"]

    assert len(client.get("/tickets", headers=_hdr(buyer)).json()) == 1
    assert len(client.get("/admin/tickets", headers=_hdr(admin)).json()) >= 2

    rep = client.post(
        f"/tickets/{tid}/messages",
        json={"message": "We have shared your invoice details."},
        headers=_hdr(admin),
    )
    assert rep.status_code == 200
    assert rep.json()["status"] == "in_progress"
    assert len(rep.json()["messages"]) == 2

    res = client.patch(f"/admin/tickets/{tid}", json={"status": "resolved"}, headers=_hdr(admin))
    assert res.status_code == 200
    assert res.json()["status"] == "resolved"


def test_plans_coupons_and_returns_in_checkout(client, db):
    _seed_defaults(db)
    admin = _mk_user(db, UserRole.ADMIN)
    buyer = _mk_user(db, UserRole.CUSTOMER)
    seller_user = _mk_user(db, UserRole.SELLER)
    seller = SellerProfile(user_id=seller_user.id, business_name="Pro Seller", status=SellerStatus.APPROVED)
    cat = Category(name="Tech", slug=f"tech-{uuid.uuid4().hex[:6]}", is_active=True)

    sp = SellerPlan(
        name="Pro 2%",
        slug=f"pro-2-{uuid.uuid4().hex[:4]}",
        monthly_price=Decimal("499.00"),
        commission_percent=Decimal("2.00"),
        max_products=500,
        is_active=True,
    )
    pp = PrimePlan(
        name="Prime Plus",
        slug=f"prime-{uuid.uuid4().hex[:4]}",
        price=Decimal("149.00"),
        duration_days=30,
        free_delivery=True,
        bonus_points_multiplier=2,
        is_active=True,
    )
    cp = Coupon(
        code="BUYBRIGHT50",
        description="INR 50 off",
        discount_type="flat",
        discount_value=Decimal("50.00"),
        min_order_amount=Decimal("500.00"),
        is_active=True,
    )
    db.add_all([seller, cat, sp, pp, cp])
    db.flush()

    prod = Product(seller_id=seller.id, category_id=cat.id, name="Keyboard", price=Decimal("1000.00"), stock=5, is_active=True)
    db.add(prod)
    db.flush()

    # Subscribe seller to 2% commission plan and buyer to Prime free-delivery + 2x points plan
    assert client.post("/seller/subscription", json={"plan_id": sp.id}, headers=_hdr(seller_user)).status_code == 201
    assert client.post("/prime/subscribe", json={"plan_id": pp.id}, headers=_hdr(buyer)).status_code == 201

    # Validate coupon BUYBRIGHT50
    val = client.get("/coupons/validate", params={"code": "BUYBRIGHT50", "subtotal": "1000.00"}).json()
    assert val["valid"] is True
    assert Decimal(val["discount_amount"]) == Decimal("50.00")

    # Checkout with Prime + BUYBRIGHT50:
    # subtotal=1000.00, delivery=0.00 (Prime), coupon=-50.00 -> total=950.00
    # seller commission=2% of 1000 = 20.00 -> seller earnings=980.00
    # points_per_100 = 10 * 2 (Prime 2x) = 20 -> net_subtotal=950 -> (950//100)*20 = 180 points
    client.post("/cart/items", json={"product_id": prod.id, "quantity": 1}, headers=_hdr(buyer))
    chk = client.post(
        "/checkout",
        json={"shipping_address": "11 Baker St, Pune", "payment_method": "upi", "coupon_code": "BUYBRIGHT50"},
        headers={**_hdr(buyer), "Idempotency-Key": f"sub-{uuid.uuid4().hex}"},
    )
    assert chk.status_code == 201
    o = chk.json()
    assert Decimal(o["delivery_fee_total"]) == Decimal("0.00")
    assert Decimal(o["coupon_discount"]) == Decimal("50.00")
    assert Decimal(o["total_amount"]) == Decimal("950.00")
    assert Decimal(o["seller_orders"][0]["commission_percent"]) == Decimal("2.00")
    assert Decimal(o["seller_orders"][0]["seller_earnings"]) == Decimal("980.00")
    assert o["points_earned"] == 180

    # Verify payment so order becomes PAID -> submit return request -> admin approves
    att = o["latest_payment_attempt"]
    client.post(f"/payments/{att['id']}/verify", json={"verification_token": att["verification_token"]}, headers=_hdr(buyer))

    ret = client.post(
        f"/orders/{o['id']}/returns",
        json={"reason": "Key switch defect", "notes": "Left shift sticks"},
        headers=_hdr(buyer),
    )
    assert ret.status_code == 201
    rid = ret.json()["id"]
    assert ret.json()["status"] == "requested"

    app = client.patch(f"/admin/returns/{rid}", params={"status": "approved"}, headers=_hdr(admin))
    assert app.status_code == 200
    assert app.json()["status"] == "approved"
