from decimal import ROUND_HALF_UP, Decimal

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models import CartItem, Category, Product, SellerProfile, SellerStatus
from app.schemas.cart import CartItemOut, CartOut
from app.services.settings_helper import get_decimal_setting

TWO_PLACES = Decimal("0.01")


def _q(val: Decimal) -> Decimal:
    return val.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _get_public_product(db: Session, product_id: int) -> Product:
    product = (
        db.query(Product)
        .join(Product.category)
        .join(Product.seller)
        .filter(
            Product.id == product_id,
            Product.is_active.is_(True),
            Category.is_active.is_(True),
            SellerProfile.status == SellerStatus.APPROVED,
        )
        .first()
    )
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found or unavailable",
        )
    return product


def get_cart(db: Session, user_id: int) -> CartOut:
    rows = (
        db.query(CartItem)
        .options(joinedload(CartItem.product).joinedload(Product.seller))
        .filter(CartItem.user_id == user_id)
        .order_by(CartItem.id.asc())
        .all()
    )

    delivery_fee_per_seller = _q(get_decimal_setting(db, "delivery_fee", "40.00"))
    items: list[CartItemOut] = []
    subtotal = Decimal("0.00")
    item_count = 0
    seller_ids: set[int] = set()

    for row in rows:
        p = row.product
        line_total = _q(p.price * row.quantity)
        subtotal += line_total
        item_count += row.quantity
        seller_ids.add(p.seller_id)
        items.append(
            CartItemOut(
                id=row.id,
                product_id=p.id,
                product_name=p.name,
                seller_id=p.seller_id,
                seller_name=p.seller.business_name,
                unit_price=_q(p.price),
                quantity=row.quantity,
                line_total=line_total,
                stock=p.stock,
                image_url=p.image_url,
            )
        )

    seller_count = len(seller_ids)
    delivery_fee_total = _q(delivery_fee_per_seller * seller_count) if seller_count > 0 else Decimal("0.00")
    total_amount = _q(subtotal + delivery_fee_total)

    return CartOut(
        items=items,
        item_count=item_count,
        seller_count=seller_count,
        subtotal=_q(subtotal),
        delivery_fee_per_seller=delivery_fee_per_seller,
        delivery_fee_total=delivery_fee_total,
        total_amount=total_amount,
    )


def add_item(db: Session, user_id: int, product_id: int, quantity: int) -> CartOut:
    product = _get_public_product(db, product_id)
    existing = (
        db.query(CartItem)
        .filter(CartItem.user_id == user_id, CartItem.product_id == product_id)
        .first()
    )
    new_qty = (existing.quantity if existing else 0) + quantity
    if new_qty > product.stock:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Only {product.stock} unit(s) available in stock",
        )

    if existing:
        existing.quantity = new_qty
    else:
        db.add(CartItem(user_id=user_id, product_id=product_id, quantity=new_qty))

    db.commit()
    return get_cart(db, user_id)


def update_item(db: Session, user_id: int, product_id: int, quantity: int) -> CartOut:
    existing = (
        db.query(CartItem)
        .filter(CartItem.user_id == user_id, CartItem.product_id == product_id)
        .first()
    )
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found in cart",
        )

    if quantity == 0:
        db.delete(existing)
        db.commit()
        return get_cart(db, user_id)

    product = _get_public_product(db, product_id)
    if quantity > product.stock:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Only {product.stock} unit(s) available in stock",
        )

    existing.quantity = quantity
    db.commit()
    return get_cart(db, user_id)


def remove_item(db: Session, user_id: int, product_id: int) -> CartOut:
    existing = (
        db.query(CartItem)
        .filter(CartItem.user_id == user_id, CartItem.product_id == product_id)
        .first()
    )
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Item not found in cart",
        )
    db.delete(existing)
    db.commit()
    return get_cart(db, user_id)


def clear_cart(db: Session, user_id: int) -> None:
    db.query(CartItem).filter(CartItem.user_id == user_id).delete()
    db.commit()
