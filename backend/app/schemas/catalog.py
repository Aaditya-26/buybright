from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class CategorySummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str


class CategoryOut(CategorySummary):
    description: str | None
    is_active: bool
    product_count: int = 0


class SellerSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_name: str


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    seller_id: int
    category_id: int
    name: str
    description: str | None
    price: Decimal
    stock: int
    image_url: str | None
    is_active: bool
    created_at: datetime
    category: CategorySummary
    seller: SellerSummary
    average_rating: Decimal = Decimal("0.0")
    reviews_count: int = 0


class ProductListResponse(BaseModel):
    items: list[ProductOut]
    total: int
    page: int
    page_size: int
    total_pages: int
