from collections import defaultdict
from decimal import ROUND_HALF_UP, Decimal

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models import (CartItem, Category, Order, OrderItem, OrderStatus,
                        Product, SellerOrder, SellerProfile, SellerStatus)
from app.schemas.order import (CheckoutRequest, OrderItemOut, OrderOut,
                               SellerOrderOut)
from app.services.settings_helper import get_decimal_setting, get_int_setting

TWO_PLACES = Decimal("0.01")
HUNDRED = Decimal("100")


def _q(val: Decimal) -> Decimal:
    return val.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _serialize_order(order: Order) -> OrderOut:
    return OrderOut(
        id=order.id,
        user_id=order.user_id,
        idempotency_key=order.idempotency_key,
        status=order.status,
        payment_method=order.payment_method,
        payment_status=order.payment_status,
        shipping_address=order.shipping_address,
        subtotal=order.subtotal,
        delivery_fee_total=order.delivery_fee_total,
        total_amount=order.total_amount,
        points_rate_snapshot=order.points_rate_snapshot,
        points_earned=order.points_earned,
        created_at=order.created_at,
        seller_orders=[
            SellerOrderOut(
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
            for so in order.seller_orders
        ],
    )


def _load_order(db: Session, order_id: int) -> Order | None:
    return (
        db.query(Order)
        .options(
            joinedload(Order.seller_orders).joinedload(SellerOrder.seller),
            joinedload(Order.seller_orders).joinedload(SellerOrder.items),
        )
        .filter(Order.id == order_id)
        .first()
    )


def checkout(
    db: Session, user_id: int, data: CheckoutRequest, idempotency_key: str
) -> OrderOut:
    # 1. Idempotency check: return existing order for the same user + key
    existing = (
        db.query(Order)
        .options(
            joinedload(Order.seller_orders).joinedload(SellerOrder.seller),
            joinedload(Order.seller_orders).joinedload(SellerOrder.items),
        )
        .filter(Order.idempotency_key == idempotency_key)
        .first()
    )
    if existing:
        if existing.user_id != user_id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Idempotency key already used by another user",
            )
        return _serialize_order(existing)

    # 2. Load cart items in deterministic product_id order to avoid deadlocks
    cart_rows = (
        db.query(CartItem)
        .filter(CartItem.user_id == user_id)
        .order_by(CartItem.product_id.asc())
        .all()
    )
    if not cart_rows:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your cart is empty",
        )

    # 3. Lock product rows in the same deterministic order (SELECT ... FOR UPDATE)
    product_ids = [row.product_id for row in cart_rows]
    locked_products = (
        db.query(Product)
        .filter(Product.id.in_(product_ids))
        .order_by(Product.id.asc())
        .with_for_update()
        .all()
    )
    product_map = {p.id: p for p in locked_products}

    # Verify availability and stock for every item before mutating anything
    grouped_items: dict[int, list[tuple[CartItem, Product]]] = defaultdict(list)
    for row in cart_rows:
        product = product_map.get(row.product_id)
        if not product or not product.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="One or more products in your cart are no longer available",
            )
        category = db.get(Category, product.category_id)
        seller = db.get(SellerProfile, product.seller_id)
        if not category or not category.is_active or not seller or seller.status != SellerStatus.APPROVED:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Product '{product.name}' is no longer available",
            )
        if product.stock < row.quantity:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for '{product.name}' (available: {product.stock})",
            )
        grouped_items[product.seller_id].append((row, product))

    # 4. Read business parameters from database settings
    delivery_fee_rate = _q(get_decimal_setting(db, "delivery_fee", "40.00"))
    commission_percent = _q(get_decimal_setting(db, "commission_percent", "5.00"))
    points_per_100 = get_int_setting(db, "points_per_100", 1)

    # 5. Simulated server-side payment status
    if data.payment_method == "cod":
        order_status = OrderStatus.PENDING_PAYMENT
        payment_status = "pending"
    else:
        order_status = OrderStatus.PAID
        payment_status = "paid"

    order = Order(
        user_id=user_id,
        idempotency_key=idempotency_key,
        status=order_status,
        payment_method=data.payment_method,
        payment_status=payment_status,
        shipping_address=data.shipping_address.strip(),
        subtotal=Decimal("0.00"),
        delivery_fee_total=Decimal("0.00"),
        total_amount=Decimal("0.00"),
        points_rate_snapshot=points_per_100,
        points_earned=0,
    )
    db.add(order)
    db.flush()

    order_subtotal = Decimal("0.00")
    order_delivery_total = Decimal("0.00")

    for seller_id, pairs in grouped_items.items():
        seller_subtotal = Decimal("0.00")
        order_items: list[OrderItem] = []

        for cart_row, product in pairs:
            product.stock -= cart_row.quantity
            unit_price = _q(product.price)
            line_total = _q(unit_price * cart_row.quantity)
            seller_subtotal += line_total
            order_items.append(
                OrderItem(
                    product_id=product.id,
                    product_name=product.name,
                    unit_price=unit_price,
                    quantity=cart_row.quantity,
                    line_total=line_total,
                )
            )

        seller_subtotal = _q(seller_subtotal)
        commission_amount = _q(seller_subtotal * commission_percent / HUNDRED)
        seller_earnings = _q(seller_subtotal - commission_amount)

        seller_order = SellerOrder(
            order_id=order.id,
            seller_id=seller_id,
            status="placed",
            subtotal=seller_subtotal,
            delivery_fee=delivery_fee_rate,
            commission_percent=commission_percent,
            commission_amount=commission_amount,
            seller_earnings=seller_earnings,
            items=order_items,
        )
        db.add(seller_order)

        order_subtotal += seller_subtotal
        order_delivery_total += delivery_fee_rate

    order.subtotal = _q(order_subtotal)
    order.delivery_fee_total = _q(order_delivery_total)
    order.total_amount = _q(order.subtotal + order.delivery_fee_total)
    order.points_earned = int(order.subtotal // HUNDRED) * points_per_100

    # Clear customer cart in the same atomic transaction
    db.query(CartItem).filter(CartItem.user_id == user_id).delete()
    db.commit()

    loaded = _load_order(db, order.id)
    assert loaded is not None
    return _serialize_order(loaded)


def list_orders(db: Session, user_id: int) -> list[OrderOut]:
    orders = (
        db.query(Order)
        .options(
            joinedload(Order.seller_orders).joinedload(SellerOrder.seller),
            joinedload(Order.seller_orders).joinedload(SellerOrder.items),
        )
        .filter(Order.user_id == user_id)
        .order_by(Order.created_at.desc(), Order.id.desc())
        .all()
    )
    return [_serialize_order(o) for o in orders]


def get_order(db: Session, user_id: int, order_id: int) -> OrderOut:
    order = _load_order(db, order_id)
    if not order or order.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )
    return _serialize_order(order)
