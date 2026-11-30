from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.seller_profile import SellerStatus


class SellerProfileCreate(BaseModel):
    business_name: str = Field(min_length=2, max_length=150)
    contact_phone: str | None = Field(default=None, max_length=20)
    description: str | None = Field(default=None, max_length=1000)


class SellerProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    business_name: str
    contact_phone: str | None
    description: str | None
    status: SellerStatus
    approved_at: datetime | None


class SellerProductCreate(BaseModel):
    category_id: int = Field(gt=0)
    name: str = Field(min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    price: Decimal = Field(ge=0)
    stock: int = Field(default=0, ge=0)
    image_url: str | None = Field(default=None, max_length=500)


class SellerProductUpdate(BaseModel):
    category_id: int | None = Field(default=None, gt=0)
    name: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    price: Decimal | None = Field(default=None, ge=0)
    stock: int | None = Field(default=None, ge=0)
    image_url: str | None = Field(default=None, max_length=500)
    is_active: bool | None = None


class SellerOrderStatusUpdate(BaseModel):
    status: Literal["placed", "packed", "shipped", "delivered"]


class SellerEarningsOut(BaseModel):
    seller_id: int
    business_name: str
    total_orders: int
    gross_subtotal: Decimal
    total_commission: Decimal
    net_earnings: Decimal
