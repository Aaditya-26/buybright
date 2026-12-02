import hashlib
import logging
import secrets

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.redis_client import redis_client
from app.core.security import hash_password, verify_password
from app.models import User, UserRole
from app.schemas.auth import (
    ForgotPasswordOut,
    RegisterRequest,
    ResetPasswordOut,
    UpdateProfileRequest,
    VerifyResetOtpOut,
)
from app.services.settings_helper import get_int_setting

logger = logging.getLogger(__name__)
RESET_OTP_TTL_SECONDS = 600
RESET_TOKEN_TTL_SECONDS = 600


def _generate_otp() -> str:
    return f"{secrets.randbelow(900000) + 100000}"


def _hash_value(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def register_customer(db: Session, data: RegisterRequest) -> User:
    email = data.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")

    user = User(
        email=email,
        password_hash=hash_password(data.password),
        full_name=data.full_name.strip(),
        phone=data.phone,
        role=UserRole.CUSTOMER,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")
    db.refresh(user)
    return user


def authenticate(db: Session, email: str, password: str) -> User:
    email = email.lower()
    fail_key = f"login_fail:{email}"
    max_failed_logins = get_int_setting(db, "max_failed_logins", 5)
    lock_seconds = get_int_setting(db, "lock_seconds", 900)

    failed = redis_client.get(fail_key)
    if failed and int(failed) >= max_failed_logins:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many failed attempts. Try again later.",
        )

    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(password, user.password_hash):
        pipe = redis_client.pipeline()
        pipe.incr(fail_key)
        pipe.expire(fail_key, lock_seconds)
        pipe.execute()
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")

    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account is disabled")

    redis_client.delete(fail_key)
    return user


def update_profile(db: Session, user: User, data: UpdateProfileRequest) -> User:
    user.full_name = data.full_name.strip()
    user.phone = data.phone.strip() if data.phone else None
    db.commit()
    db.refresh(user)
    return user


def request_password_reset(db: Session, email: str) -> ForgotPasswordOut:
    cleaned_email = email.lower().strip()
    user = db.scalar(select(User).where(User.email == cleaned_email))
    if user and user.is_active:
        otp = _generate_otp()
        otp_key = f"pwd_reset_otp:{cleaned_email}"
        redis_client.set(otp_key, _hash_value(otp), ex=RESET_OTP_TTL_SECONDS)
        logger.info("Password reset OTP generated for user_id=%s", user.id)

    return ForgotPasswordOut(
        message="If an active account exists for this email, a 6-digit verification code has been issued."
    )


def verify_reset_otp(db: Session, email: str, otp: str) -> VerifyResetOtpOut:
    cleaned_email = email.lower().strip()
    otp_key = f"pwd_reset_otp:{cleaned_email}"
    stored_hash = redis_client.get(otp_key)
    if not stored_hash or stored_hash != _hash_value(otp.strip()):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Invalid or expired verification code",
        )

    user = db.scalar(select(User).where(User.email == cleaned_email))
    if not user or not user.is_active:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Invalid or expired verification code",
        )

    redis_client.delete(otp_key)
    reset_token = secrets.token_urlsafe(32)
    token_key = f"pwd_reset_token:{_hash_value(reset_token)}"
    redis_client.set(token_key, str(user.id), ex=RESET_TOKEN_TTL_SECONDS)
    return VerifyResetOtpOut(
        reset_token=reset_token,
        message="Verification code confirmed. You may now set a new password.",
    )


def reset_password(db: Session, reset_token: str, new_password: str) -> ResetPasswordOut:
    token_key = f"pwd_reset_token:{_hash_value(reset_token.strip())}"
    user_id_raw = redis_client.get(token_key)
    if not user_id_raw:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Invalid or expired password reset token",
        )

    user = db.get(User, int(user_id_raw))
    if not user or not user.is_active:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Account not found or inactive",
        )

    user.password_hash = hash_password(new_password)
    db.commit()

    redis_client.delete(token_key)
    redis_client.delete(f"login_fail:{user.email}")
    return ResetPasswordOut(message="Password updated successfully. You can now sign in.")
