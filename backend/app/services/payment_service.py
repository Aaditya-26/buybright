import hashlib
import hmac
from datetime import datetime, timezone
from decimal import ROUND_HALF_UP, Decimal

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.models import (
    Order,
    OrderStatus,
    PaymentAttempt,
    PaymentStatus,
    Product,
    SellerOrder,
    SellerProfile,
    WalletTransaction,
)
from app.schemas.payment import (
    FailPaymentRequest,
    PaymentAttemptOut,
    VerifyPaymentRequest,
)
from app.services.engagement_service import record_stock_movement
from app.services.wallet_service import get_or_create_wallet

TWO_PLACES = Decimal("0.01")


def _q(val: Decimal) -> Decimal:
    return val.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def compute_verification_token(attempt: PaymentAttempt) -> str:
    payload = f"{attempt.id}:{attempt.gateway_ref}:{_q(attempt.amount)}".encode("utf-8")
    return hmac.new(settings.secret_key.encode("utf-8"), payload, hashlib.sha256).hexdigest()


def serialize_payment_attempt(
    attempt: PaymentAttempt, *, include_token: bool = False
) -> PaymentAttemptOut:
    token = (
        compute_verification_token(attempt)
        if include_token and attempt.status == PaymentStatus.INITIATED
        else None
    )
    return PaymentAttemptOut(
        id=attempt.id,
        order_id=attempt.order_id,
        user_id=attempt.user_id,
        method=attempt.method,
        provider=attempt.provider,
        amount=attempt.amount,
        status=attempt.status,
        gateway_ref=attempt.gateway_ref,
        payment_reference=attempt.payment_reference,
        failure_reason=attempt.failure_reason,
        verified_at=attempt.verified_at,
        verification_token=token,
        created_at=attempt.created_at,
    )


def get_payment_attempt(db: Session, user_id: int, attempt_id: int) -> PaymentAttemptOut:
    attempt = db.get(PaymentAttempt, attempt_id)
    if not attempt or attempt.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment attempt not found",
        )
    return serialize_payment_attempt(attempt, include_token=True)


def list_order_payments(db: Session, user_id: int, order_id: int) -> list[PaymentAttemptOut]:
    order = db.get(Order, order_id)
    if not order or order.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )
    attempts = (
        db.query(PaymentAttempt)
        .filter(PaymentAttempt.order_id == order_id)
        .order_by(PaymentAttempt.id.desc())
        .all()
    )
    return [serialize_payment_attempt(a, include_token=True) for a in attempts]


def verify_payment(
    db: Session, user_id: int, attempt_id: int, data: VerifyPaymentRequest
) -> PaymentAttemptOut:
    attempt = (
        db.query(PaymentAttempt)
        .filter(PaymentAttempt.id == attempt_id)
        .with_for_update()
        .first()
    )
    if not attempt or attempt.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment attempt not found",
        )

    order = (
        db.query(Order)
        .filter(Order.id == attempt.order_id)
        .with_for_update()
        .first()
    )
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )

    if attempt.status == PaymentStatus.SUCCEEDED:
        return serialize_payment_attempt(attempt)

    if attempt.status == PaymentStatus.FAILED or order.status == OrderStatus.CANCELLED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot verify a failed or cancelled payment attempt",
        )

    expected_token = compute_verification_token(attempt)
    if not hmac.compare_digest(expected_token, data.verification_token.strip()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid payment verification token",
        )

    attempt.status = PaymentStatus.SUCCEEDED
    attempt.verified_at = datetime.now(timezone.utc)
    attempt.payment_reference = (data.payment_reference or attempt.gateway_ref).strip()
    attempt.failure_reason = None

    order.status = OrderStatus.PAID
    order.payment_status = "paid"

    # Award loyalty points upon confirmed payment
    if order.points_earned > 0:
        customer_wallet = get_or_create_wallet(db, order.user_id, lock=True)
        customer_wallet.points_balance += order.points_earned
        db.add(
            WalletTransaction(
                wallet_id=customer_wallet.id,
                tx_type="points_earned",
                points_delta=order.points_earned,
                cash_delta=Decimal("0.00"),
                reference_type="order",
                reference_id=order.id,
                description=f"Earned {order.points_earned} points on Order #{order.id}",
            )
        )

    # Credit seller wallets in deterministic seller_user_id order
    seller_orders = (
        db.query(SellerOrder)
        .options(joinedload(SellerOrder.seller))
        .filter(SellerOrder.order_id == order.id)
        .all()
    )
    earnings_by_user: dict[int, Decimal] = {}
    for so in seller_orders:
        seller_profile: SellerProfile | None = so.seller or db.get(SellerProfile, so.seller_id)
        if seller_profile is not None:
            earnings_by_user[seller_profile.user_id] = _q(
                earnings_by_user.get(seller_profile.user_id, Decimal("0.00"))
                + so.seller_earnings
            )

    for seller_user_id in sorted(earnings_by_user.keys()):
        earned_amt = earnings_by_user[seller_user_id]
        seller_wallet = get_or_create_wallet(db, seller_user_id, lock=True)
        seller_wallet.cash_balance = _q(seller_wallet.cash_balance + earned_amt)
        db.add(
            WalletTransaction(
                wallet_id=seller_wallet.id,
                tx_type="seller_earning",
                points_delta=0,
                cash_delta=earned_amt,
                reference_type="order",
                reference_id=order.id,
                description=f"Earnings from Order #{order.id}",
            )
        )

    db.commit()
    db.refresh(attempt)
    return serialize_payment_attempt(attempt)


def fail_payment(
    db: Session, user_id: int, attempt_id: int, data: FailPaymentRequest
) -> PaymentAttemptOut:
    attempt = (
        db.query(PaymentAttempt)
        .filter(PaymentAttempt.id == attempt_id)
        .with_for_update()
        .first()
    )
    if not attempt or attempt.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment attempt not found",
        )

    order = (
        db.query(Order)
        .filter(Order.id == attempt.order_id)
        .with_for_update()
        .first()
    )
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )

    if attempt.status == PaymentStatus.FAILED:
        return serialize_payment_attempt(attempt)

    if attempt.status == PaymentStatus.SUCCEEDED or order.status == OrderStatus.PAID:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot fail an already verified payment",
        )

    attempt.status = PaymentStatus.FAILED
    attempt.failure_reason = data.reason.strip()
    order.status = OrderStatus.CANCELLED
    order.payment_status = "failed"

    # Load seller orders and restore stock in deterministic product_id order
    seller_orders = (
        db.query(SellerOrder)
        .options(joinedload(SellerOrder.items))
        .filter(SellerOrder.order_id == order.id)
        .all()
    )
    qty_by_product: dict[int, int] = {}
    for so in seller_orders:
        so.status = "cancelled"
        for item in so.items:
            qty_by_product[item.product_id] = (
                qty_by_product.get(item.product_id, 0) + item.quantity
            )

    if qty_by_product:
        locked_products = (
            db.query(Product)
            .filter(Product.id.in_(list(qty_by_product.keys())))
            .order_by(Product.id.asc())
            .with_for_update()
            .all()
        )
        for product in locked_products:
            qty = qty_by_product[product.id]
            product.stock += qty
            record_stock_movement(
                db,
                product_id=product.id,
                delta=qty,
                stock_after=product.stock,
                movement_type="payment_failed_restore",
                actor_user_id=user_id,
                reference_type="order",
                reference_id=order.id,
                note=f"Restored stock from failed payment for Order #{order.id}",
            )

    # Refund redeemed loyalty points if any were deducted at checkout
    if order.points_redeemed > 0:
        customer_wallet = get_or_create_wallet(db, order.user_id, lock=True)
        customer_wallet.points_balance += order.points_redeemed
        db.add(
            WalletTransaction(
                wallet_id=customer_wallet.id,
                tx_type="points_refund",
                points_delta=order.points_redeemed,
                cash_delta=Decimal("0.00"),
                reference_type="order",
                reference_id=order.id,
                description=f"Refunded {order.points_redeemed} redeemed points for cancelled Order #{order.id}",
            )
        )

    db.commit()
    db.refresh(attempt)
    return serialize_payment_attempt(attempt)
