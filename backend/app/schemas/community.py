from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.order_return import ReturnStatus
from app.models.subscription import SubscriptionStatus
from app.models.support import TicketStatus


class WishlistAddRequest(BaseModel):
    product_id: int


class WishlistItemOut(BaseModel):
    id: int
    product_id: int
    product_name: str
    price: Decimal
    stock: int
    image_url: str | None
    category_slug: str
    seller_name: str
    created_at: datetime


class TicketCreateRequest(BaseModel):
    requester_name: str = Field(min_length=2, max_length=150)
    requester_email: EmailStr
    category: str = Field(default="General Support", min_length=2, max_length=80)
    subject: str = Field(min_length=3, max_length=200)
    message: str = Field(min_length=5, max_length=3000)
    order_id: int | None = None


class TicketReplyRequest(BaseModel):
    message: str = Field(min_length=2, max_length=3000)


class TicketStatusUpdate(BaseModel):
    status: TicketStatus


class TicketMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ticket_id: int
    sender_user_id: int | None
    sender_role: str
    message: str
    created_at: datetime


class SupportTicketOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ticket_number: str
    user_id: int | None
    requester_name: str
    requester_email: str
    category: str
    subject: str
    status: TicketStatus
    order_id: int | None
    created_at: datetime
    messages: list[TicketMessageOut]


class OrderReturnCreate(BaseModel):
    reason: str = Field(min_length=3, max_length=160)
    notes: str | None = Field(default=None, max_length=1000)


class OrderReturnOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    return_number: str
    order_id: int
    user_id: int
    reason: str
    notes: str | None
    refund_amount: Decimal
    status: ReturnStatus
    created_at: datetime


class SellerPlanOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    monthly_price: Decimal
    commission_percent: Decimal
    max_products: int
    description: str | None
    is_active: bool


class PrimePlanOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    price: Decimal
    duration_days: int
    free_delivery: bool
    bonus_points_multiplier: int
    description: str | None
    is_active: bool


class PlansCatalogOut(BaseModel):
    seller_plans: list[SellerPlanOut]
    prime_plans: list[PrimePlanOut]


class SubscribePlanRequest(BaseModel):
    plan_id: int


class SellerSubscriptionOut(BaseModel):
    id: int
    seller_id: int
    plan: SellerPlanOut
    status: SubscriptionStatus
    started_at: datetime
    expires_at: datetime


class PrimeSubscriptionOut(BaseModel):
    id: int
    user_id: int
    plan: PrimePlanOut
    status: SubscriptionStatus
    started_at: datetime
    expires_at: datetime


class CouponCreateRequest(BaseModel):
    code: str = Field(min_length=3, max_length=40)
    description: str | None = Field(default=None, max_length=250)
    discount_type: str = Field(default="flat", pattern="^(flat|percent)$")
    discount_value: Decimal = Field(gt=0)
    min_order_amount: Decimal = Field(default=Decimal("0.00"), ge=0)
    max_discount_amount: Decimal | None = Field(default=None, gt=0)


class CouponValidateOut(BaseModel):
    code: str
    valid: bool
    discount_amount: Decimal
    message: str


class CouponOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    description: str | None
    discount_type: str
    discount_value: Decimal
    min_order_amount: Decimal
    max_discount_amount: Decimal | None
    is_active: bool
