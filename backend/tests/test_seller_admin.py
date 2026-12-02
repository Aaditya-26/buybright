import uuid
from decimal import Decimal

from app.core.security import create_access_token, hash_password
from app.models import (Category, SellerProfile, SellerStatus, Setting, User,
                        UserRole)


def _auth(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id)}"}


def _make_user(db, role: UserRole = UserRole.CUSTOMER) -> User:
    u = User(
        email=f"sa_{uuid.uuid4().hex[:8]}@buybright.com",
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
        ("commission_percent", "5.00", "decimal"),
        ("delivery_fee", "40.00", "decimal"),
        ("points_per_100", "1", "int"),
    ]:
        if db.get(Setting, k) is None:
            db.add(Setting(key=k, value=v, value_type=t, description=k))
    db.flush()


def test_seller_onboarding_and_admin_approval_flow(client, db):
    applicant = _make_user(db, UserRole.CUSTOMER)
    admin = _make_user(db, UserRole.ADMIN)

    # Customer applies to become a seller
    r_app = client.post(
        "/seller/profile",
        json={"business_name": "Sunrise Traders", "contact_phone": "9876543210"},
        headers=_auth(applicant),
    )
    assert r_app.status_code == 201
    seller_id = r_app.json()["id"]
    assert r_app.json()["status"] == "pending"

    # Non-admin cannot access admin endpoints
    assert client.get("/admin/sellers", headers=_auth(applicant)).status_code == 403

    # Admin lists pending sellers and approves
    r_list = client.get("/admin/sellers", params={"status": "pending"}, headers=_auth(admin))
    assert r_list.status_code == 200
    assert any(s["id"] == seller_id for s in r_list.json())

    r_ok = client.post(f"/admin/sellers/{seller_id}/approve", headers=_auth(admin))
    assert r_ok.status_code == 200
    assert r_ok.json()["status"] == "approved"

    db.refresh(applicant)
    assert applicant.role == UserRole.SELLER


def test_seller_product_crud_ownership_and_suspend(client, db):
    admin = _make_user(db, UserRole.ADMIN)
    u1 = _make_user(db, UserRole.SELLER)
    u2 = _make_user(db, UserRole.SELLER)
    s1 = SellerProfile(user_id=u1.id, business_name="Shop 1", status=SellerStatus.APPROVED)
    s2 = SellerProfile(user_id=u2.id, business_name="Shop 2", status=SellerStatus.APPROVED)
    cat = Category(name="Electronics", slug="electronics", is_active=True)
    db.add_all([s1, s2, cat])
    db.flush()

    # s1 creates a product
    r_create = client.post(
        "/seller/products",
        json={"category_id": cat.id, "name": "Desk Lamp", "price": "799.00", "stock": 15},
        headers=_auth(u1),
    )
    assert r_create.status_code == 201
    prod_id = r_create.json()["id"]

    # s1 lists own products; s2 does not see s1's product
    assert len(client.get("/seller/products", headers=_auth(u1)).json()) == 1
    assert len(client.get("/seller/products", headers=_auth(u2)).json()) == 0

    # s2 cannot update or delete s1's product
    assert client.patch(f"/seller/products/{prod_id}", json={"price": "1.00"}, headers=_auth(u2)).status_code == 404
    assert client.delete(f"/seller/products/{prod_id}", headers=_auth(u2)).status_code == 404

    # s1 updates own product
    r_upd = client.patch(f"/seller/products/{prod_id}", json={"stock": 20}, headers=_auth(u1))
    assert r_upd.status_code == 200
    assert r_upd.json()["stock"] == 20

    # Admin suspends s1 -> s1 is blocked from seller product endpoints
    assert client.post(f"/admin/sellers/{s1.id}/suspend", headers=_auth(admin)).status_code == 200
    assert client.get("/seller/products", headers=_auth(u1)).status_code == 403


def test_seller_orders_earnings_and_admin_dashboard_settings(client, db):
    _seed_settings(db)
    admin = _make_user(db, UserRole.ADMIN)
    seller_user = _make_user(db, UserRole.SELLER)
    buyer = _make_user(db, UserRole.CUSTOMER)
    seller = SellerProfile(user_id=seller_user.id, business_name="Bright Goods", status=SellerStatus.APPROVED)
    cat = Category(name="Books", slug="books", is_active=True)
    db.add_all([seller, cat])
    db.flush()

    # Admin updates commission to 10.00%
    assert client.put("/admin/settings/commission_percent", json={"value": "invalid"}, headers=_auth(admin)).status_code == 400
    r_set = client.put("/admin/settings/commission_percent", json={"value": "10.00"}, headers=_auth(admin))
    assert r_set.status_code == 200
    assert r_set.json()["value"] == "10.00"

    # Seller creates product and buyer checks out
    p_res = client.post(
        "/seller/products",
        json={"category_id": cat.id, "name": "Hardcover Journal", "price": "500.00", "stock": 10},
        headers=_auth(seller_user),
    )
    prod_id = p_res.json()["id"]

    client.post("/cart/items", json={"product_id": prod_id, "quantity": 2}, headers=_auth(buyer))
    chk = client.post(
        "/checkout",
        json={"shipping_address": "10 Main St, Mumbai", "payment_method": "upi"},
        headers={**_auth(buyer), "Idempotency-Key": f"sa-{uuid.uuid4().hex}"},
    )
    assert chk.status_code == 201
    att = chk.json()["latest_payment_attempt"]
    assert client.post(
        f"/payments/{att['id']}/verify",
        json={"verification_token": att["verification_token"]},
        headers=_auth(buyer),
    ).status_code == 200

    # Seller views order & updates status
    s_orders = client.get("/seller/orders", headers=_auth(seller_user)).json()
    assert len(s_orders) == 1
    so_id = s_orders[0]["id"]
    assert client.patch(f"/seller/orders/{so_id}/status", json={"status": "packed"}, headers=_auth(seller_user)).json()["status"] == "packed"

    # Seller earnings (10% of 1000.00 = 100.00 commission, 900.00 net)
    earnings = client.get("/seller/earnings", headers=_auth(seller_user)).json()
    assert earnings["total_orders"] == 1
    assert Decimal(earnings["gross_subtotal"]) == Decimal("1000.00")
    assert Decimal(earnings["total_commission"]) == Decimal("100.00")
    assert Decimal(earnings["net_earnings"]) == Decimal("900.00")

    # Admin dashboard analytics
    dash = client.get("/admin/dashboard", headers=_auth(admin)).json()
    assert dash["total_orders"] == 1
    assert dash["paid_orders"] == 1
    assert Decimal(dash["gross_gmv"]) == Decimal("1000.00")
    assert Decimal(dash["platform_commission_revenue"]) == Decimal("100.00")
    assert "commission_amount" in dash["revenue_rule"]
