from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.models.seller_profile import SellerStatus


class AdminSellerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    business_name: str
    contact_phone: str | None
    description: str | None
    status: SellerStatus
    approved_by_id: int | None
    approved_at: datetime | None
    created_at: datetime


class SettingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    key: str
    value: str
    value_type: str
    description: str | None
    updated_at: datetime


class SettingUpdate(BaseModel):
    value: str = Field(min_length=1, max_length=500)


class AdminDashboardOut(BaseModel):
    total_users: int
    total_customers: int
    total_sellers: int
    pending_sellers: int
    approved_sellers: int
    total_products: int
    total_orders: int
    paid_orders: int
    gross_gmv: Decimal
    platform_commission_revenue: Decimal
    revenue_rule: str
