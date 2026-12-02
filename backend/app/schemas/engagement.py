from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class PriceHistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    old_price: Decimal | None
    new_price: Decimal
    reason: str | None
    created_at: datetime


class PriceAlertCreate(BaseModel):
    product_id: int
    target_price: Decimal | None = Field(default=None, gt=0)


class PriceAlertOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    current_price: Decimal
    target_price: Decimal | None
    is_active: bool
    last_triggered_at: datetime | None
    created_at: datetime


class ProductReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    title: str = Field(min_length=3, max_length=160)
    comment: str = Field(min_length=5, max_length=2000)


class ProductReviewOut(BaseModel):
    id: int
    product_id: int
    user_id: int
    author_name: str
    rating: int
    title: str
    comment: str
    is_verified_purchase: bool
    created_at: datetime


class ProductReviewsSummaryOut(BaseModel):
    average_rating: Decimal
    review_count: int
    rating_breakdown: dict[int, int]
    reviews: list[ProductReviewOut]


class StockMovementOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    delta: int
    stock_after: int
    movement_type: str
    reference_type: str | None
    reference_id: int | None
    actor_user_id: int | None
    note: str | None
    created_at: datetime


class AuditLogOut(BaseModel):
    id: int
    actor_user_id: int | None
    actor_email: str | None
    action: str
    entity_type: str
    entity_id: str
    details: str | None
    created_at: datetime
