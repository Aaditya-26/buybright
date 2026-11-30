from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class CartItemAdd(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(default=1, ge=1, le=50)


class CartItemUpdate(BaseModel):
    quantity: int = Field(ge=0, le=50)


class CartItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    product_name: str
    seller_id: int
    seller_name: str
    unit_price: Decimal
    quantity: int
    line_total: Decimal
    stock: int
    image_url: str | None = None


class CartOut(BaseModel):
    items: list[CartItemOut]
    item_count: int
    seller_count: int
    subtotal: Decimal
    delivery_fee_per_seller: Decimal
    delivery_fee_total: Decimal
    total_amount: Decimal
