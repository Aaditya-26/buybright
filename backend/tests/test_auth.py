import uuid

from app.models import User, UserRole
from app.core.security import hash_password

PASSWORD = "Passw0rd!x"


def new_email() -> str:
    return f"user_{uuid.uuid4().hex[:8]}@buybright.com"


def register(client, email, **extra):
    body = {"email": email, "password": PASSWORD, "full_name": "Test User", **extra}
    return client.post("/auth/register", json=body)


def login(client, email, password=PASSWORD):
    return client.post("/auth/login", data={"username": email, "password": password})


def test_register_login_me_flow(client):
    email = new_email()
    r = register(client, email)
    assert r.status_code == 201
    assert r.json()["role"] == "customer"
    assert "password" not in r.json() and "password_hash" not in r.json()

    token = login(client, email).json()["access_token"]
    me = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == email


def test_client_cannot_choose_role(client):
    r = register(client, new_email(), role="admin")
    assert r.status_code == 201
    assert r.json()["role"] == "customer"


def test_duplicate_email_rejected(client):
    email = new_email()
    assert register(client, email).status_code == 201
    assert register(client, email).status_code == 409


def test_wrong_password_rejected(client):
    email = new_email()
    register(client, email)
    assert login(client, email, "WrongPass123").status_code == 401


def test_password_is_stored_hashed(client, db):
    email = new_email()
    register(client, email)
    user = db.query(User).filter_by(email=email).one()
    assert user.password_hash != PASSWORD
    assert user.password_hash.startswith("$2")


def test_me_requires_token(client):
    assert client.get("/auth/me").status_code == 401


def test_customer_blocked_from_admin_route(client):
    email = new_email()
    register(client, email)
    token = login(client, email).json()["access_token"]
    r = client.get("/auth/admin-only", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 403


def test_admin_allowed_on_admin_route(client, db):
    email = new_email()
    db.add(User(email=email, password_hash=hash_password(PASSWORD),
                full_name="Admin", role=UserRole.ADMIN))
    db.commit()
    token = login(client, email).json()["access_token"]
    r = client.get("/auth/admin-only", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200


def test_forgot_verify_reset_password_and_update_me(client, monkeypatch):
    email = new_email()
    register(client, email)

    # Patch OTP generator deterministically for test verification
    monkeypatch.setattr("app.services.auth_service._generate_otp", lambda: "739201")

    req = client.post("/auth/forgot-password", json={"email": email})
    assert req.status_code == 200

    # Wrong OTP fails
    bad_otp = client.post("/auth/verify-reset-otp", json={"email": email, "otp": "000000"})
    assert bad_otp.status_code == 400

    # Valid OTP returns one-time reset token
    ok_otp = client.post("/auth/verify-reset-otp", json={"email": email, "otp": "739201"})
    assert ok_otp.status_code == 200
    reset_token = ok_otp.json()["reset_token"]

    # OTP cannot be reused once consumed
    reuse_otp = client.post("/auth/verify-reset-otp", json={"email": email, "otp": "739201"})
    assert reuse_otp.status_code == 400

    # Reset password & login with new password
    rst = client.post(
        "/auth/reset-password",
        json={"reset_token": reset_token, "new_password": "NewStrongPassword!9"},
    )
    assert rst.status_code == 200
    assert login(client, email, PASSWORD).status_code == 401
    new_tok = login(client, email, "NewStrongPassword!9")
    assert new_tok.status_code == 200

    # Reset token cannot be reused
    assert (
        client.post(
            "/auth/reset-password",
            json={"reset_token": reset_token, "new_password": "AnotherPassword!9"},
        ).status_code
        == 400
    )

    # Update profile name/phone via PATCH /auth/me
    token = new_tok.json()["access_token"]
    upd = client.patch(
        "/auth/me",
        json={"full_name": "Updated Buyer", "phone": "9876543210"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert upd.status_code == 200
    assert upd.json()["full_name"] == "Updated Buyer"
    assert upd.json()["phone"] == "9876543210"


