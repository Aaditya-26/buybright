from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.deps import get_db, require_roles
from app.models import User, UserRole
from app.schemas.payment import (
    FailPaymentRequest,
    PaymentAttemptOut,
    VerifyPaymentRequest,
)
from app.services import payment_service

router = APIRouter(tags=["Payments"])


@router.get("/payments/{attempt_id}", response_model=PaymentAttemptOut)
def get_payment_attempt(
    attempt_id: int,
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return payment_service.get_payment_attempt(db, user.id, attempt_id)


@router.get("/orders/{order_id}/payments", response_model=list[PaymentAttemptOut])
def list_order_payments(
    order_id: int,
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return payment_service.list_order_payments(db, user.id, order_id)


@router.post("/payments/{attempt_id}/verify", response_model=PaymentAttemptOut)
def verify_payment(
    attempt_id: int,
    data: VerifyPaymentRequest,
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return payment_service.verify_payment(db, user.id, attempt_id, data)


@router.post("/payments/{attempt_id}/fail", response_model=PaymentAttemptOut)
def fail_payment(
    attempt_id: int,
    data: FailPaymentRequest,
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return payment_service.fail_payment(db, user.id, attempt_id, data)
