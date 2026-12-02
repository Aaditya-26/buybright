import uuid
from datetime import datetime, timedelta, timezone
from decimal import ROUND_HALF_UP, Decimal

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models import (
    Coupon,
    Order,
    OrderReturn,
    OrderStatus,
    PrimePlan,
    PrimeSubscription,
    ReturnStatus,
    SellerPlan,
    SellerProfile,
    SellerSubscription,
    SubscriptionStatus,
)
from app.schemas.community import (
    CouponCreateRequest,
    CouponOut,
    CouponValidateOut,
    OrderReturnCreate,
    OrderReturnOut,
    PlansCatalogOut,
    PrimePlanOut,
    PrimeSubscriptionOut,
    SellerPlanOut,
    SellerSubscriptionOut,
)
from app.services.engagement_service import record_audit_log

TWO_PLACES = Decimal("0.01")
HUNDRED = Decimal("100")


def _q(v: Decimal) -> Decimal:
    return v.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def list_plans(db: Session) -> PlansCatalogOut:
    seller_plans = (
        db.query(SellerPlan)
        .filter(SellerPlan.is_active.is_(True))
        .order_by(SellerPlan.monthly_price.asc())
        .all()
    )
    prime_plans = (
        db.query(PrimePlan)
        .filter(PrimePlan.is_active.is_(True))
        .order_by(PrimePlan.price.asc())
        .all()
    )
    return PlansCatalogOut(
        seller_plans=[SellerPlanOut.model_validate(p) for p in seller_plans],
        prime_plans=[PrimePlanOut.model_validate(p) for p in prime_plans],
    )


def get_active_seller_subscription(
    db: Session, seller_id: int
) -> SellerSubscription | None:
    now = datetime.now(timezone.utc)
    sub = (
        db.query(SellerSubscription)
        .options(joinedload(SellerSubscription.plan))
        .filter(
            SellerSubscription.seller_id == seller_id,
            SellerSubscription.status == SubscriptionStatus.ACTIVE,
        )
        .order_by(SellerSubscription.id.desc())
        .first()
    )
    if sub and sub.expires_at < now:
        sub.status = SubscriptionStatus.EXPIRED
        db.flush()
        return None
    return sub


def get_seller_subscription_out(db: Session, user_id: int) -> SellerSubscriptionOut | None:
    seller = db.query(SellerProfile).filter(SellerProfile.user_id == user_id).first()
    if not seller:
        return None
    sub = get_active_seller_subscription(db, seller.id)
    db.commit()
    if not sub:
        return None
    return SellerSubscriptionOut(
        id=sub.id,
        seller_id=sub.seller_id,
        plan=SellerPlanOut.model_validate(sub.plan),
        status=sub.status,
        started_at=sub.started_at,
        expires_at=sub.expires_at,
    )


def subscribe_seller_plan(
    db: Session, user_id: int, plan_id: int
) -> SellerSubscriptionOut:
    seller = db.query(SellerProfile).filter(SellerProfile.user_id == user_id).first()
    if not seller:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Seller profile not found")

    plan = db.get(SellerPlan, plan_id)
    if not plan or not plan.is_active:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Seller plan not found")

    # Cancel any currently active seller subscriptions cleanly
    db.query(SellerSubscription).filter(
        SellerSubscription.seller_id == seller.id,
        SellerSubscription.status == SubscriptionStatus.ACTIVE,
    ).update({"status": SubscriptionStatus.CANCELLED})

    now = datetime.now(timezone.utc)
    sub = SellerSubscription(
        seller_id=seller.id,
        plan_id=plan.id,
        status=SubscriptionStatus.ACTIVE,
        started_at=now,
        expires_at=now + timedelta(days=30),
    )
    db.add(sub)
    db.commit()
    db.refresh(sub)
    return SellerSubscriptionOut(
        id=sub.id,
        seller_id=sub.seller_id,
        plan=SellerPlanOut.model_validate(plan),
        status=sub.status,
        started_at=sub.started_at,
        expires_at=sub.expires_at,
    )


def get_active_prime_subscription(db: Session, user_id: int) -> PrimeSubscription | None:
    now = datetime.now(timezone.utc)
    sub = (
        db.query(PrimeSubscription)
        .options(joinedload(PrimeSubscription.plan))
        .filter(
            PrimeSubscription.user_id == user_id,
            PrimeSubscription.status == SubscriptionStatus.ACTIVE,
        )
        .order_by(PrimeSubscription.id.desc())
        .first()
    )
    if sub and sub.expires_at < now:
        sub.status = SubscriptionStatus.EXPIRED
        db.flush()
        return None
    return sub


def get_prime_subscription_out(db: Session, user_id: int) -> PrimeSubscriptionOut | None:
    sub = get_active_prime_subscription(db, user_id)
    db.commit()
    if not sub:
        return None
    return PrimeSubscriptionOut(
        id=sub.id,
        user_id=sub.user_id,
        plan=PrimePlanOut.model_validate(sub.plan),
        status=sub.status,
        started_at=sub.started_at,
        expires_at=sub.expires_at,
    )


def subscribe_prime_plan(db: Session, user_id: int, plan_id: int) -> PrimeSubscriptionOut:
    plan = db.get(PrimePlan, plan_id)
    if not plan or not plan.is_active:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Prime plan not found")

    db.query(PrimeSubscription).filter(
        PrimeSubscription.user_id == user_id,
        PrimeSubscription.status == SubscriptionStatus.ACTIVE,
    ).update({"status": SubscriptionStatus.CANCELLED})

    now = datetime.now(timezone.utc)
    sub = PrimeSubscription(
        user_id=user_id,
        plan_id=plan.id,
        status=SubscriptionStatus.ACTIVE,
        started_at=now,
        expires_at=now + timedelta(days=plan.duration_days),
    )
    db.add(sub)
    db.commit()
    db.refresh(sub)
    return PrimeSubscriptionOut(
        id=sub.id,
        user_id=sub.user_id,
        plan=PrimePlanOut.model_validate(plan),
        status=sub.status,
        started_at=sub.started_at,
        expires_at=sub.expires_at,
    )


def calculate_coupon_discount(
    db: Session, code: str, subtotal: Decimal
) -> tuple[Coupon, Decimal]:
    cleaned = code.strip().upper()
    coupon = (
        db.query(Coupon)
        .filter(Coupon.code == cleaned, Coupon.is_active.is_(True))
        .first()
    )
    if not coupon:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid or inactive coupon code")

    if subtotal < coupon.min_order_amount:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"Minimum order subtotal of INR {coupon.min_order_amount} required for {coupon.code}",
        )

    if coupon.discount_type == "percent":
        discount = _q(subtotal * coupon.discount_value / HUNDRED)
        if coupon.max_discount_amount is not None:
            discount = min(discount, _q(coupon.max_discount_amount))
    else:
        discount = min(_q(coupon.discount_value), _q(subtotal))

    return coupon, _q(discount)


def validate_coupon(db: Session, code: str, subtotal: Decimal) -> CouponValidateOut:
    try:
        coupon, discount = calculate_coupon_discount(db, code, subtotal)
        return CouponValidateOut(
            code=coupon.code,
            valid=True,
            discount_amount=discount,
            message=coupon.description or f"Coupon {coupon.code} applied (-INR {discount})",
        )
    except HTTPException as exc:
        return CouponValidateOut(
            code=code.strip().upper(),
            valid=False,
            discount_amount=Decimal("0.00"),
            message=str(exc.detail),
        )


def list_coupons(db: Session) -> list[CouponOut]:
    rows = db.query(Coupon).order_by(Coupon.id.desc()).all()
    return [CouponOut.model_validate(r) for r in rows]


def create_coupon(db: Session, admin_id: int, data: CouponCreateRequest) -> CouponOut:
    cleaned_code = data.code.strip().upper()
    if db.query(Coupon).filter(Coupon.code == cleaned_code).first():
        raise HTTPException(status.HTTP_409_CONFLICT, "Coupon code already exists")
    coupon = Coupon(
        code=cleaned_code,
        description=data.description,
        discount_type=data.discount_type,
        discount_value=data.discount_value,
        min_order_amount=data.min_order_amount,
        max_discount_amount=data.max_discount_amount,
        is_active=True,
    )
    db.add(coupon)
    record_audit_log(
        db,
        actor_user_id=admin_id,
        action="coupon_created",
        entity_type="coupon",
        entity_id=cleaned_code,
        details=f"Created coupon {cleaned_code}",
    )
    db.commit()
    db.refresh(coupon)
    return CouponOut.model_validate(coupon)


def create_order_return(
    db: Session, user_id: int, order_id: int, data: OrderReturnCreate
) -> OrderReturnOut:
    order = db.get(Order, order_id)
    if not order or order.user_id != user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")

    if order.status != OrderStatus.PAID:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Only paid orders are eligible for a return request",
        )

    existing = (
        db.query(OrderReturn)
        .filter(OrderReturn.order_id == order_id, OrderReturn.status != ReturnStatus.REJECTED)
        .first()
    )
    if existing:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Return request {existing.return_number} already exists for this order",
        )

    ret = OrderReturn(
        return_number=f"RET-{uuid.uuid4().hex[:6].upper()}",
        order_id=order.id,
        user_id=user_id,
        reason=data.reason.strip(),
        notes=data.notes.strip() if data.notes else None,
        refund_amount=order.total_amount,
        status=ReturnStatus.REQUESTED,
    )
    db.add(ret)
    db.commit()
    db.refresh(ret)
    return OrderReturnOut.model_validate(ret)


def list_my_returns(db: Session, user_id: int) -> list[OrderReturnOut]:
    rows = (
        db.query(OrderReturn)
        .filter(OrderReturn.user_id == user_id)
        .order_by(OrderReturn.id.desc())
        .all()
    )
    return [OrderReturnOut.model_validate(r) for r in rows]


def list_admin_returns(db: Session) -> list[OrderReturnOut]:
    rows = db.query(OrderReturn).order_by(OrderReturn.id.desc()).all()
    return [OrderReturnOut.model_validate(r) for r in rows]


def update_return_status(
    db: Session, admin_id: int, return_id: int, new_status: ReturnStatus
) -> OrderReturnOut:
    ret = db.get(OrderReturn, return_id)
    if not ret:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Return request not found")

    ret.status = new_status
    record_audit_log(
        db,
        actor_user_id=admin_id,
        action="order_return_updated",
        entity_type="order_return",
        entity_id=ret.id,
        details=f"Return {ret.return_number} set to {new_status.value}",
    )
    db.commit()
    db.refresh(ret)
    return OrderReturnOut.model_validate(ret)
