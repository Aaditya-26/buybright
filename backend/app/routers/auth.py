from fastapi import APIRouter, Depends, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.deps import get_current_user, get_db, require_roles
from app.models import User, UserRole
from app.schemas.auth import (
    ForgotPasswordOut,
    ForgotPasswordRequest,
    RegisterRequest,
    ResetPasswordOut,
    ResetPasswordRequest,
    TokenOut,
    UpdateProfileRequest,
    UserOut,
    VerifyResetOtpOut,
    VerifyResetOtpRequest,
)
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    return auth_service.register_customer(db, data)


@router.post("/login", response_model=TokenOut)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = auth_service.authenticate(db, form.username, form.password)
    return TokenOut(access_token=create_access_token(user.id))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.patch("/me", response_model=UserOut)
def update_me(
    data: UpdateProfileRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return auth_service.update_profile(db, user, data)


@router.post("/forgot-password", response_model=ForgotPasswordOut)
def forgot_password(data: ForgotPasswordRequest, db: Session = Depends(get_db)):
    return auth_service.request_password_reset(db, data.email)


@router.post("/verify-reset-otp", response_model=VerifyResetOtpOut)
def verify_reset_otp(data: VerifyResetOtpRequest, db: Session = Depends(get_db)):
    return auth_service.verify_reset_otp(db, data.email, data.otp)


@router.post("/reset-password", response_model=ResetPasswordOut)
def reset_password(data: ResetPasswordRequest, db: Session = Depends(get_db)):
    return auth_service.reset_password(db, data.reset_token, data.new_password)


@router.get("/admin-only", tags=["Auth"])
def admin_only(user: User = Depends(require_roles(UserRole.ADMIN))):
    return {"message": f"Hello admin {user.full_name}"}
