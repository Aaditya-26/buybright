from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.deps import get_db, require_roles
from app.models import User, UserRole
from app.schemas.engagement import (
    PriceAlertCreate,
    PriceAlertOut,
    PriceHistoryOut,
    ProductReviewCreate,
    ProductReviewOut,
    ProductReviewsSummaryOut,
)
from app.services import engagement_service

router = APIRouter(tags=["Price History, Alerts & Reviews"])


@router.get("/products/{product_id}/price-history", response_model=list[PriceHistoryOut])
def get_price_history(product_id: int, db: Session = Depends(get_db)):
    return engagement_service.get_product_price_history(db, product_id)


@router.get("/price-alerts", response_model=list[PriceAlertOut])
def list_my_price_alerts(
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return engagement_service.list_price_alerts(db, user.id)


@router.post("/price-alerts", response_model=PriceAlertOut, status_code=status.HTTP_201_CREATED)
def create_or_update_price_alert(
    data: PriceAlertCreate,
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return engagement_service.upsert_price_alert(db, user.id, data)


@router.delete("/price-alerts/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_price_alert(
    product_id: int,
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    engagement_service.delete_price_alert(db, user.id, product_id)


@router.get("/products/{product_id}/reviews", response_model=ProductReviewsSummaryOut)
def get_product_reviews(product_id: int, db: Session = Depends(get_db)):
    return engagement_service.get_product_reviews(db, product_id)


@router.post(
    "/products/{product_id}/reviews",
    response_model=ProductReviewOut,
    status_code=status.HTTP_201_CREATED,
)
def submit_product_review(
    product_id: int,
    data: ProductReviewCreate,
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return engagement_service.create_or_update_review(db, user.id, product_id, data)
