from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.deps import get_db, require_roles
from app.models import User, UserRole
from app.schemas.order import CheckoutRequest, OrderOut
from app.services import order_service

router = APIRouter(tags=["Checkout & Orders"])


@router.post("/checkout", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def checkout(
    data: CheckoutRequest,
    idempotency_key_header: str | None = Header(default=None, alias="Idempotency-Key"),
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    key = (idempotency_key_header or data.idempotency_key or "").strip()
    if len(key) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Idempotency-Key header or idempotency_key (min 8 chars) is required",
        )
    return order_service.checkout(db, user.id, data, key)


@router.get("/orders", response_model=list[OrderOut])
def list_my_orders(
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return order_service.list_orders(db, user.id)


@router.get("/orders/{order_id}", response_model=OrderOut)
def get_my_order(
    order_id: int,
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return order_service.get_order(db, user.id, order_id)
