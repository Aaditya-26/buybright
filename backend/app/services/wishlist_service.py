from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models import Category, Product, SellerProfile, SellerStatus, Wishlist
from app.schemas.community import WishlistItemOut


def _serialize_wishlist_item(w: Wishlist) -> WishlistItemOut:
    p = w.product
    return WishlistItemOut(
        id=w.id,
        product_id=w.product_id,
        product_name=p.name,
        price=p.price,
        stock=p.stock,
        image_url=p.image_url,
        category_slug=p.category.slug if p.category else str(p.category_id),
        seller_name=p.seller.business_name if p.seller else "Verified Seller",
        created_at=w.created_at,
    )


def list_wishlist(db: Session, user_id: int) -> list[WishlistItemOut]:
    rows = (
        db.query(Wishlist)
        .options(
            joinedload(Wishlist.product).joinedload(Product.category),
            joinedload(Wishlist.product).joinedload(Product.seller),
        )
        .filter(Wishlist.user_id == user_id)
        .order_by(Wishlist.id.desc())
        .all()
    )
    return [_serialize_wishlist_item(r) for r in rows if r.product and r.product.is_active]


def add_to_wishlist(db: Session, user_id: int, product_id: int) -> WishlistItemOut:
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
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found or unavailable")

    row = (
        db.query(Wishlist)
        .filter(Wishlist.user_id == user_id, Wishlist.product_id == product_id)
        .first()
    )
    if row is None:
        row = Wishlist(user_id=user_id, product_id=product_id)
        db.add(row)
        db.commit()

    loaded = (
        db.query(Wishlist)
        .options(
            joinedload(Wishlist.product).joinedload(Product.category),
            joinedload(Wishlist.product).joinedload(Product.seller),
        )
        .filter(Wishlist.id == row.id)
        .one()
    )
    return _serialize_wishlist_item(loaded)


def remove_from_wishlist(db: Session, user_id: int, product_id: int) -> None:
    row = (
        db.query(Wishlist)
        .filter(Wishlist.user_id == user_id, Wishlist.product_id == product_id)
        .first()
    )
    if not row:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Wishlist item not found")
    db.delete(row)
    db.commit()
