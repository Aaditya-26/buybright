from datetime import datetime, timezone
from decimal import ROUND_HALF_UP, Decimal

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models import (
    AuditLog,
    Order,
    OrderItem,
    OrderStatus,
    PriceAlert,
    PriceHistory,
    Product,
    ProductReview,
    SellerOrder,
    SellerProfile,
    StockMovement,
)
from app.schemas.engagement import (
    AuditLogOut,
    PriceAlertCreate,
    PriceAlertOut,
    PriceHistoryOut,
    ProductReviewCreate,
    ProductReviewOut,
    ProductReviewsSummaryOut,
    StockMovementOut,
)


def record_price_history(
    db: Session,
    *,
    product_id: int,
    old_price: Decimal | None,
    new_price: Decimal,
    changed_by_id: int | None = None,
    reason: str | None = None,
) -> PriceHistory:
    entry = PriceHistory(
        product_id=product_id,
        old_price=old_price,
        new_price=new_price,
        changed_by_id=changed_by_id,
        reason=reason,
    )
    db.add(entry)

    # Trigger matching active price alerts on price drops
    if old_price is not None and new_price < old_price:
        now = datetime.now(timezone.utc)
        alerts = (
            db.query(PriceAlert)
            .filter(PriceAlert.product_id == product_id, PriceAlert.is_active.is_(True))
            .all()
        )
        for alert in alerts:
            if alert.target_price is None or new_price <= alert.target_price:
                alert.last_triggered_at = now

    return entry


def record_stock_movement(
    db: Session,
    *,
    product_id: int,
    delta: int,
    stock_after: int,
    movement_type: str,
    actor_user_id: int | None = None,
    reference_type: str | None = None,
    reference_id: int | None = None,
    note: str | None = None,
) -> StockMovement:
    entry = StockMovement(
        product_id=product_id,
        delta=delta,
        stock_after=stock_after,
        movement_type=movement_type,
        actor_user_id=actor_user_id,
        reference_type=reference_type,
        reference_id=reference_id,
        note=note,
    )
    db.add(entry)
    return entry


def record_audit_log(
    db: Session,
    *,
    actor_user_id: int | None,
    action: str,
    entity_type: str,
    entity_id: int | str,
    details: str | None = None,
) -> AuditLog:
    entry = AuditLog(
        actor_user_id=actor_user_id,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        details=details,
    )
    db.add(entry)
    return entry


def get_product_price_history(db: Session, product_id: int) -> list[PriceHistoryOut]:
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    rows = (
        db.query(PriceHistory)
        .filter(PriceHistory.product_id == product_id)
        .order_by(PriceHistory.created_at.asc(), PriceHistory.id.asc())
        .all()
    )
    if not rows:
        # Fallback synthetic baseline if product was seeded before tracking existed
        return [
            PriceHistoryOut(
                id=0,
                product_id=product.id,
                old_price=None,
                new_price=product.price,
                reason="Current listing price",
                created_at=product.created_at,
            )
        ]
    return [PriceHistoryOut.model_validate(r) for r in rows]


def list_price_alerts(db: Session, user_id: int) -> list[PriceAlertOut]:
    rows = (
        db.query(PriceAlert)
        .options(joinedload(PriceAlert.product))
        .filter(PriceAlert.user_id == user_id, PriceAlert.is_active.is_(True))
        .order_by(PriceAlert.id.desc())
        .all()
    )
    return [
        PriceAlertOut(
            id=r.id,
            product_id=r.product_id,
            product_name=r.product.name if r.product else f"Product #{r.product_id}",
            current_price=r.product.price if r.product else Decimal("0.00"),
            target_price=r.target_price,
            is_active=r.is_active,
            last_triggered_at=r.last_triggered_at,
            created_at=r.created_at,
        )
        for r in rows
    ]


def upsert_price_alert(db: Session, user_id: int, data: PriceAlertCreate) -> PriceAlertOut:
    product = db.get(Product, data.product_id)
    if not product or not product.is_active:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")

    alert = (
        db.query(PriceAlert)
        .filter(PriceAlert.user_id == user_id, PriceAlert.product_id == data.product_id)
        .first()
    )
    if alert:
        alert.target_price = data.target_price
        alert.is_active = True
    else:
        alert = PriceAlert(
            user_id=user_id,
            product_id=data.product_id,
            target_price=data.target_price,
            is_active=True,
        )
        db.add(alert)
    db.commit()
    db.refresh(alert)
    return PriceAlertOut(
        id=alert.id,
        product_id=alert.product_id,
        product_name=product.name,
        current_price=product.price,
        target_price=alert.target_price,
        is_active=alert.is_active,
        last_triggered_at=alert.last_triggered_at,
        created_at=alert.created_at,
    )


def delete_price_alert(db: Session, user_id: int, product_id: int) -> None:
    alert = (
        db.query(PriceAlert)
        .filter(PriceAlert.user_id == user_id, PriceAlert.product_id == product_id)
        .first()
    )
    if not alert:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Price alert not found")
    db.delete(alert)
    db.commit()


def get_product_reviews(db: Session, product_id: int) -> ProductReviewsSummaryOut:
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")

    rows = (
        db.query(ProductReview)
        .options(joinedload(ProductReview.user))
        .filter(ProductReview.product_id == product_id)
        .order_by(ProductReview.created_at.desc(), ProductReview.id.desc())
        .all()
    )
    count = len(rows)
    breakdown = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0}
    total_stars = 0
    for r in rows:
        breakdown[r.rating] = breakdown.get(r.rating, 0) + 1
        total_stars += r.rating

    avg = (
        (Decimal(total_stars) / Decimal(count)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
        if count > 0
        else Decimal("0.0")
    )
    return ProductReviewsSummaryOut(
        average_rating=avg,
        review_count=count,
        rating_breakdown=breakdown,
        reviews=[
            ProductReviewOut(
                id=r.id,
                product_id=r.product_id,
                user_id=r.user_id,
                author_name=r.user.full_name if r.user else "Verified Customer",
                rating=r.rating,
                title=r.title,
                comment=r.comment,
                is_verified_purchase=r.is_verified_purchase,
                created_at=r.created_at,
            )
            for r in rows
        ],
    )


def create_or_update_review(
    db: Session, user_id: int, product_id: int, data: ProductReviewCreate
) -> ProductReviewOut:
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")

    purchased = (
        db.query(OrderItem.id)
        .join(SellerOrder, OrderItem.seller_order_id == SellerOrder.id)
        .join(Order, SellerOrder.order_id == Order.id)
        .filter(
            Order.user_id == user_id,
            Order.status == OrderStatus.PAID,
            OrderItem.product_id == product_id,
        )
        .first()
        is not None
    )

    review = (
        db.query(ProductReview)
        .filter(ProductReview.user_id == user_id, ProductReview.product_id == product_id)
        .first()
    )
    if review:
        review.rating = data.rating
        review.title = data.title.strip()
        review.comment = data.comment.strip()
        review.is_verified_purchase = review.is_verified_purchase or purchased
    else:
        review = ProductReview(
            product_id=product_id,
            user_id=user_id,
            rating=data.rating,
            title=data.title.strip(),
            comment=data.comment.strip(),
            is_verified_purchase=purchased,
        )
        db.add(review)
    db.commit()

    loaded = (
        db.query(ProductReview)
        .options(joinedload(ProductReview.user))
        .filter(ProductReview.id == review.id)
        .one()
    )
    return ProductReviewOut(
        id=loaded.id,
        product_id=loaded.product_id,
        user_id=loaded.user_id,
        author_name=loaded.user.full_name if loaded.user else "Customer",
        rating=loaded.rating,
        title=loaded.title,
        comment=loaded.comment,
        is_verified_purchase=loaded.is_verified_purchase,
        created_at=loaded.created_at,
    )


def list_seller_stock_movements(
    db: Session, user_id: int, product_id: int | None = None
) -> list[StockMovementOut]:
    seller = db.query(SellerProfile).filter(SellerProfile.user_id == user_id).first()
    if not seller:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Seller profile not found")

    q = (
        db.query(StockMovement)
        .join(Product, StockMovement.product_id == Product.id)
        .options(joinedload(StockMovement.product))
        .filter(Product.seller_id == seller.id)
    )
    if product_id is not None:
        q = q.filter(StockMovement.product_id == product_id)
    rows = q.order_by(StockMovement.id.desc()).limit(200).all()
    return [
        StockMovementOut(
            id=r.id,
            product_id=r.product_id,
            product_name=r.product.name if r.product else f"Product #{r.product_id}",
            delta=r.delta,
            stock_after=r.stock_after,
            movement_type=r.movement_type,
            reference_type=r.reference_type,
            reference_id=r.reference_id,
            actor_user_id=r.actor_user_id,
            note=r.note,
            created_at=r.created_at,
        )
        for r in rows
    ]


def list_admin_stock_movements(
    db: Session, product_id: int | None = None
) -> list[StockMovementOut]:
    q = db.query(StockMovement).options(joinedload(StockMovement.product))
    if product_id is not None:
        q = q.filter(StockMovement.product_id == product_id)
    rows = q.order_by(StockMovement.id.desc()).limit(200).all()
    return [
        StockMovementOut(
            id=r.id,
            product_id=r.product_id,
            product_name=r.product.name if r.product else f"Product #{r.product_id}",
            delta=r.delta,
            stock_after=r.stock_after,
            movement_type=r.movement_type,
            reference_type=r.reference_type,
            reference_id=r.reference_id,
            actor_user_id=r.actor_user_id,
            note=r.note,
            created_at=r.created_at,
        )
        for r in rows
    ]


def list_audit_logs(db: Session, action: str | None = None) -> list[AuditLogOut]:
    q = db.query(AuditLog).options(joinedload(AuditLog.actor))
    if action:
        q = q.filter(AuditLog.action == action)
    rows = q.order_by(AuditLog.id.desc()).limit(200).all()
    return [
        AuditLogOut(
            id=r.id,
            actor_user_id=r.actor_user_id,
            actor_email=r.actor.email if r.actor else None,
            action=r.action,
            entity_type=r.entity_type,
            entity_id=r.entity_id,
            details=r.details,
            created_at=r.created_at,
        )
        for r in rows
    ]


def get_review_stats_map(db: Session, product_ids: list[int]) -> dict[int, tuple[Decimal, int]]:
    if not product_ids:
        return {}
    rows = (
        db.query(
            ProductReview.product_id,
            func.avg(ProductReview.rating),
            func.count(ProductReview.id),
        )
        .filter(ProductReview.product_id.in_(product_ids))
        .group_by(ProductReview.product_id)
        .all()
    )
    out: dict[int, tuple[Decimal, int]] = {}
    for pid, avg_val, cnt in rows:
        avg_dec = (
            Decimal(str(avg_val)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
            if avg_val is not None
            else Decimal("0.0")
        )
        out[pid] = (avg_dec, int(cnt or 0))
    return out
