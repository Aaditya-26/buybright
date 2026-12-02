from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models import (Category, Order, OrderStatus, Product, SellerOrder,
                        SellerProfile, SellerStatus, User)
from app.schemas.catalog import ProductOut
from app.schemas.order import OrderItemOut, SellerOrderOut
from app.schemas.seller import (SellerEarningsOut, SellerProductCreate,
                                SellerProductUpdate, SellerProfileCreate)
from app.services.engagement_service import (record_price_history,
                                             record_stock_movement)


def apply_seller_profile(db: Session, user: User, data: SellerProfileCreate) -> SellerProfile:
    profile = db.query(SellerProfile).filter(SellerProfile.user_id == user.id).first()
    if profile is None:
        profile = SellerProfile(
            user_id=user.id,
            business_name=data.business_name.strip(),
            contact_phone=data.contact_phone,
            description=data.description,
            status=SellerStatus.PENDING,
        )
        db.add(profile)
    else:
        profile.business_name = data.business_name.strip()
        profile.contact_phone = data.contact_phone
        profile.description = data.description
    db.commit()
    db.refresh(profile)
    return profile


def get_my_seller_profile(db: Session, user_id: int) -> SellerProfile:
    profile = db.query(SellerProfile).filter(SellerProfile.user_id == user_id).first()
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Seller profile not found",
        )
    return profile


def require_approved_seller(db: Session, user_id: int) -> SellerProfile:
    profile = get_my_seller_profile(db, user_id)
    if profile.status != SellerStatus.APPROVED:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Seller account is not approved",
        )
    return profile


def list_seller_products(db: Session, user_id: int) -> list[ProductOut]:
    seller = require_approved_seller(db, user_id)
    return (
        db.query(Product)
        .options(joinedload(Product.category), joinedload(Product.seller))
        .filter(Product.seller_id == seller.id)
        .order_by(Product.id.desc())
        .all()
    )


def create_seller_product(db: Session, user_id: int, data: SellerProductCreate) -> ProductOut:
    seller = require_approved_seller(db, user_id)
    cat = db.get(Category, data.category_id)
    if not cat or not cat.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Category not found or inactive",
        )

    product = Product(
        seller_id=seller.id,
        category_id=cat.id,
        name=data.name.strip(),
        description=data.description,
        price=data.price,
        stock=data.stock,
        image_url=data.image_url,
        is_active=True,
    )
    db.add(product)
    db.flush()
    record_price_history(
        db,
        product_id=product.id,
        old_price=None,
        new_price=product.price,
        changed_by_id=user_id,
        reason="Initial product listing",
    )
    if product.stock > 0:
        record_stock_movement(
            db,
            product_id=product.id,
            delta=product.stock,
            stock_after=product.stock,
            movement_type="initial_stock",
            actor_user_id=user_id,
            reference_type="product",
            reference_id=product.id,
            note="Initial inventory on product creation",
        )
    db.commit()
    return (
        db.query(Product)
        .options(joinedload(Product.category), joinedload(Product.seller))
        .filter(Product.id == product.id)
        .one()
    )


def update_seller_product(
    db: Session, user_id: int, product_id: int, data: SellerProductUpdate
) -> ProductOut:
    seller = require_approved_seller(db, user_id)
    product = db.query(Product).filter(Product.id == product_id, Product.seller_id == seller.id).first()
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    old_price = product.price
    old_stock = product.stock

    if data.category_id is not None:
        cat = db.get(Category, data.category_id)
        if not cat or not cat.is_active:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Category not found or inactive",
            )
        product.category_id = cat.id
    if data.name is not None:
        product.name = data.name.strip()
    if data.description is not None:
        product.description = data.description
    if data.price is not None and data.price != old_price:
        product.price = data.price
        record_price_history(
            db,
            product_id=product.id,
            old_price=old_price,
            new_price=data.price,
            changed_by_id=user_id,
            reason="Seller price update",
        )
    if data.stock is not None and data.stock != old_stock:
        delta = data.stock - old_stock
        product.stock = data.stock
        record_stock_movement(
            db,
            product_id=product.id,
            delta=delta,
            stock_after=data.stock,
            movement_type="seller_adjustment",
            actor_user_id=user_id,
            reference_type="product",
            reference_id=product.id,
            note="Seller inventory adjustment",
        )
    if data.image_url is not None:
        product.image_url = data.image_url
    if data.is_active is not None:
        product.is_active = data.is_active

    db.commit()
    return (
        db.query(Product)
        .options(joinedload(Product.category), joinedload(Product.seller))
        .filter(Product.id == product.id)
        .one()
    )


def deactivate_seller_product(db: Session, user_id: int, product_id: int) -> None:
    seller = require_approved_seller(db, user_id)
    product = db.query(Product).filter(Product.id == product_id, Product.seller_id == seller.id).first()
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )
    product.is_active = False
    db.commit()


def list_seller_orders(db: Session, user_id: int) -> list[SellerOrderOut]:
    seller = require_approved_seller(db, user_id)
    rows = (
        db.query(SellerOrder)
        .options(joinedload(SellerOrder.seller), joinedload(SellerOrder.items))
        .filter(SellerOrder.seller_id == seller.id)
        .order_by(SellerOrder.created_at.desc(), SellerOrder.id.desc())
        .all()
    )
    return [_serialize_seller_order(so) for so in rows]


def update_seller_order_status(
    db: Session, user_id: int, seller_order_id: int, new_status: str
) -> SellerOrderOut:
    seller = require_approved_seller(db, user_id)
    so = (
        db.query(SellerOrder)
        .options(joinedload(SellerOrder.seller), joinedload(SellerOrder.items))
        .filter(SellerOrder.id == seller_order_id, SellerOrder.seller_id == seller.id)
        .first()
    )
    if not so:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Seller order not found",
        )
    so.status = new_status
    db.commit()
    db.refresh(so)
    return _serialize_seller_order(so)


def get_seller_earnings(db: Session, user_id: int) -> SellerEarningsOut:
    seller = require_approved_seller(db, user_id)
    row = (
        db.query(
            func.count(SellerOrder.id),
            func.coalesce(func.sum(SellerOrder.subtotal), Decimal("0.00")),
            func.coalesce(func.sum(SellerOrder.commission_amount), Decimal("0.00")),
            func.coalesce(func.sum(SellerOrder.seller_earnings), Decimal("0.00")),
        )
        .join(SellerOrder.order)
        .filter(
            SellerOrder.seller_id == seller.id,
            Order.status != OrderStatus.CANCELLED,
        )
        .one()
    )
    return SellerEarningsOut(
        seller_id=seller.id,
        business_name=seller.business_name,
        total_orders=row[0],
        gross_subtotal=row[1],
        total_commission=row[2],
        net_earnings=row[3],
    )


def _serialize_seller_order(so: SellerOrder) -> SellerOrderOut:
    return SellerOrderOut(
        id=so.id,
        seller_id=so.seller_id,
        seller_name=so.seller.business_name,
        status=so.status,
        subtotal=so.subtotal,
        delivery_fee=so.delivery_fee,
        commission_percent=so.commission_percent,
        commission_amount=so.commission_amount,
        seller_earnings=so.seller_earnings,
        items=[
            OrderItemOut(
                id=it.id,
                product_id=it.product_id,
                product_name=it.product_name,
                unit_price=it.unit_price,
                quantity=it.quantity,
                line_total=it.line_total,
            )
            for it in so.items
        ],
    )
