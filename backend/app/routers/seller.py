from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.deps import get_db, require_roles
from app.models import User, UserRole
from app.schemas.catalog import ProductOut
from app.schemas.order import SellerOrderOut
from app.schemas.seller import (SellerEarningsOut, SellerOrderStatusUpdate,
                                SellerProductCreate, SellerProductUpdate,
                                SellerProfileCreate, SellerProfileOut)
from app.schemas.wallet import (PayoutCreateRequest, SellerPayoutOut,
                                SellerPayoutsSummaryOut)
from app.services import seller_service, wallet_service

router = APIRouter(prefix="/seller", tags=["Seller"])


@router.post("/profile", response_model=SellerProfileOut, status_code=status.HTTP_201_CREATED)
def apply_seller_profile(
    data: SellerProfileCreate,
    user: User = Depends(require_roles(UserRole.CUSTOMER, UserRole.SELLER)),
    db: Session = Depends(get_db),
):
    return seller_service.apply_seller_profile(db, user, data)


@router.get("/profile", response_model=SellerProfileOut)
def get_my_seller_profile(
    user: User = Depends(require_roles(UserRole.CUSTOMER, UserRole.SELLER)),
    db: Session = Depends(get_db),
):
    return seller_service.get_my_seller_profile(db, user.id)


@router.get("/products", response_model=list[ProductOut])
def list_my_products(
    user: User = Depends(require_roles(UserRole.SELLER)),
    db: Session = Depends(get_db),
):
    return seller_service.list_seller_products(db, user.id)


@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_my_product(
    data: SellerProductCreate,
    user: User = Depends(require_roles(UserRole.SELLER)),
    db: Session = Depends(get_db),
):
    return seller_service.create_seller_product(db, user.id, data)


@router.patch("/products/{product_id}", response_model=ProductOut)
def update_my_product(
    product_id: int,
    data: SellerProductUpdate,
    user: User = Depends(require_roles(UserRole.SELLER)),
    db: Session = Depends(get_db),
):
    return seller_service.update_seller_product(db, user.id, product_id, data)


@router.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_product(
    product_id: int,
    user: User = Depends(require_roles(UserRole.SELLER)),
    db: Session = Depends(get_db),
):
    seller_service.deactivate_seller_product(db, user.id, product_id)


@router.get("/orders", response_model=list[SellerOrderOut])
def list_my_seller_orders(
    user: User = Depends(require_roles(UserRole.SELLER)),
    db: Session = Depends(get_db),
):
    return seller_service.list_seller_orders(db, user.id)


@router.patch("/orders/{seller_order_id}/status", response_model=SellerOrderOut)
def update_my_seller_order_status(
    seller_order_id: int,
    data: SellerOrderStatusUpdate,
    user: User = Depends(require_roles(UserRole.SELLER)),
    db: Session = Depends(get_db),
):
    return seller_service.update_seller_order_status(db, user.id, seller_order_id, data.status)


@router.get("/earnings", response_model=SellerEarningsOut)
def get_my_earnings(
    user: User = Depends(require_roles(UserRole.SELLER)),
    db: Session = Depends(get_db),
):
    return seller_service.get_seller_earnings(db, user.id)


@router.get("/payouts", response_model=SellerPayoutsSummaryOut)
def list_my_payouts(
    user: User = Depends(require_roles(UserRole.SELLER)),
    db: Session = Depends(get_db),
):
    return wallet_service.list_seller_payouts(db, user.id)


@router.post("/payouts", response_model=SellerPayoutOut, status_code=status.HTTP_201_CREATED)
def request_my_payout(
    data: PayoutCreateRequest,
    user: User = Depends(require_roles(UserRole.SELLER)),
    db: Session = Depends(get_db),
):
    return wallet_service.request_seller_payout(db, user.id, data.amount, data.notes)


@router.get("/stock-movements")
def get_my_stock_movements(
    product_id: int | None = None,
    user: User = Depends(require_roles(UserRole.SELLER)),
    db: Session = Depends(get_db),
):
    from app.services import engagement_service
    return engagement_service.list_seller_stock_movements(db, user.id, product_id)
