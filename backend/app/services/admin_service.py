from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models import (Order, OrderStatus, Product, SellerOrder,
                        SellerProfile, SellerStatus, Setting, User, UserRole)
from app.schemas.admin import AdminDashboardOut
from app.services.engagement_service import record_audit_log


def list_sellers(db: Session, status_filter: SellerStatus | None = None) -> list[SellerProfile]:
    query = db.query(SellerProfile)
    if status_filter is not None:
        query = query.filter(SellerProfile.status == status_filter)
    return query.order_by(SellerProfile.id.desc()).all()


def approve_seller(db: Session, seller_id: int, admin_id: int) -> SellerProfile:
    seller = db.get(SellerProfile, seller_id)
    if not seller:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Seller profile not found",
        )
    seller.status = SellerStatus.APPROVED
    seller.approved_by_id = admin_id
    seller.approved_at = datetime.now(timezone.utc)

    user = db.get(User, seller.user_id)
    if user and user.role == UserRole.CUSTOMER:
        user.role = UserRole.SELLER

    record_audit_log(
        db,
        actor_user_id=admin_id,
        action="seller_approved",
        entity_type="seller_profile",
        entity_id=seller.id,
        details=f"Approved seller '{seller.business_name}'",
    )
    db.commit()
    db.refresh(seller)
    return seller


def suspend_seller(db: Session, seller_id: int, admin_id: int | None = None) -> SellerProfile:
    seller = db.get(SellerProfile, seller_id)
    if not seller:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Seller profile not found",
        )
    seller.status = SellerStatus.SUSPENDED
    record_audit_log(
        db,
        actor_user_id=admin_id,
        action="seller_suspended",
        entity_type="seller_profile",
        entity_id=seller.id,
        details=f"Suspended seller '{seller.business_name}'",
    )
    db.commit()
    db.refresh(seller)
    return seller


def list_settings(db: Session) -> list[Setting]:
    return db.query(Setting).order_by(Setting.key.asc()).all()


def update_setting(db: Session, key: str, raw_value: str, admin_id: int) -> Setting:
    setting = db.get(Setting, key)
    if not setting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Setting not found",
        )

    cleaned = raw_value.strip()
    if setting.value_type == "int":
        try:
            int(cleaned)
        except ValueError:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Value must be an integer")
    elif setting.value_type == "decimal":
        try:
            Decimal(cleaned)
        except InvalidOperation:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Value must be a valid decimal")
    elif setting.value_type == "bool":
        if cleaned.lower() not in {"true", "false"}:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Value must be 'true' or 'false'")
        cleaned = cleaned.lower()

    old_val = setting.value
    setting.value = cleaned
    setting.updated_by_id = admin_id
    record_audit_log(
        db,
        actor_user_id=admin_id,
        action="setting_updated",
        entity_type="setting",
        entity_id=setting.key,
        details=f"Updated setting '{setting.key}' from '{old_val}' to '{cleaned}'",
    )
    db.commit()
    db.refresh(setting)
    return setting


def get_dashboard_analytics(db: Session) -> AdminDashboardOut:
    total_users = db.query(func.count(User.id)).scalar() or 0
    total_customers = db.query(func.count(User.id)).filter(User.role == UserRole.CUSTOMER).scalar() or 0
    total_sellers = db.query(func.count(SellerProfile.id)).scalar() or 0
    pending_sellers = (
        db.query(func.count(SellerProfile.id))
        .filter(SellerProfile.status == SellerStatus.PENDING)
        .scalar()
        or 0
    )
    approved_sellers = (
        db.query(func.count(SellerProfile.id))
        .filter(SellerProfile.status == SellerStatus.APPROVED)
        .scalar()
        or 0
    )
    total_products = db.query(func.count(Product.id)).filter(Product.is_active.is_(True)).scalar() or 0
    total_orders = db.query(func.count(Order.id)).scalar() or 0
    paid_orders = (
        db.query(func.count(Order.id))
        .filter(Order.status == OrderStatus.PAID)
        .scalar()
        or 0
    )
    gross_gmv = (
        db.query(func.coalesce(func.sum(Order.subtotal), Decimal("0.00")))
        .filter(Order.status != OrderStatus.CANCELLED)
        .scalar()
    )
    platform_commission_revenue = (
        db.query(func.coalesce(func.sum(SellerOrder.commission_amount), Decimal("0.00")))
        .join(SellerOrder.order)
        .filter(Order.status != OrderStatus.CANCELLED)
        .scalar()
    )

    return AdminDashboardOut(
        total_users=total_users,
        total_customers=total_customers,
        total_sellers=total_sellers,
        pending_sellers=pending_sellers,
        approved_sellers=approved_sellers,
        total_products=total_products,
        total_orders=total_orders,
        paid_orders=paid_orders,
        gross_gmv=gross_gmv,
        platform_commission_revenue=platform_commission_revenue,
        revenue_rule="Platform revenue equals the sum of SellerOrder.commission_amount snapshotted from the database commission_percent setting at checkout (excludes cancelled orders).",
    )
