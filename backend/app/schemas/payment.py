from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.models.payment import PaymentStatus


class PaymentAttemptOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_id: int
    user_id: int
    method: str
    provider: str
    amount: Decimal
    status: PaymentStatus
    gateway_ref: str
    payment_reference: str | None = None
    failure_reason: str | None = None
    verified_at: datetime | None = None
    verification_token: str | None = None
    created_at: datetime


class VerifyPaymentRequest(BaseModel):
    verification_token: str = Field(min_length=16, max_length=128)
    payment_reference: str | None = Field(default=None, min_length=3, max_length=120)


class FailPaymentRequest(BaseModel):
    reason: str = Field(default="Payment declined or cancelled by user", min_length=3, max_length=300)
