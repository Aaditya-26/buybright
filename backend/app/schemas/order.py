from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.order import OrderStatus
from app.schemas.payment import PaymentAttemptOut


class CheckoutRequest(BaseModel):
    shipping_address: str = Field(min_length=5, max_length=500)
    payment_method: Literal["upi", "card", "cod"] = "upi"
    idempotency_key: str | None = Field(default=None, min_length=8, max_length=100)
    redeem_points: int = Field(default=0, ge=0)
    coupon_code: str | None = Field(default=None, max_length=40)


class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    product_name: str
    unit_price: Decimal
    quantity: int
    line_total: Decimal


class SellerOrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    seller_id: int
    seller_name: str
    status: str
    subtotal: Decimal
    delivery_fee: Decimal
    commission_percent: Decimal
    commission_amount: Decimal
    seller_earnings: Decimal
    items: list[OrderItemOut]


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    idempotency_key: str
    status: OrderStatus
    payment_method: str
    payment_status: str
    shipping_address: str
    subtotal: Decimal
    delivery_fee_total: Decimal
    points_redeemed: int
    points_discount: Decimal
    coupon_code: str | None = None
    coupon_discount: Decimal = Decimal("0.00")
    total_amount: Decimal
    points_rate_snapshot: int
    points_earned: int
    created_at: datetime
    seller_orders: list[SellerOrderOut]
    latest_payment_attempt: PaymentAttemptOut | None = None
