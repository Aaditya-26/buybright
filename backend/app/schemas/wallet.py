from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.models.wallet import PayoutStatus


class WalletTransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tx_type: str
    points_delta: int
    cash_delta: Decimal
    reference_type: str | None
    reference_id: int | None
    description: str | None
    created_at: datetime


class WalletOut(BaseModel):
    points_balance: int
    cash_balance: Decimal
    point_value: Decimal
    points_redeem_cap_percent: int
    transactions: list[WalletTransactionOut]


class PayoutCreateRequest(BaseModel):
    amount: Decimal = Field(gt=0)
    notes: str | None = Field(default=None, max_length=500)


class SellerPayoutOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    seller_id: int
    business_name: str
    amount: Decimal
    status: PayoutStatus
    notes: str | None
    reviewed_by_id: int | None
    reviewed_at: datetime | None
    created_at: datetime


class SellerPayoutsSummaryOut(BaseModel):
    available_balance: Decimal
    payouts: list[SellerPayoutOut]
