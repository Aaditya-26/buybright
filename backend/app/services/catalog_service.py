import math
from decimal import Decimal
from typing import Literal

from fastapi import HTTPException, status
from sqlalchemy import and_, func, or_
from sqlalchemy.orm import Session, joinedload

from app.models import Category, Product, SellerProfile, SellerStatus
from app.schemas.catalog import (CategoryOut, CategorySummary,
                                 ProductListResponse, ProductOut, SellerSummary)
from app.services.engagement_service import get_review_stats_map

SortOption = Literal["newest", "price_asc", "price_desc", "name_asc"]


def list_categories(db: Session) -> list[CategoryOut]:
    active_product_join = and_(
        Product.category_id == Category.id,
        Product.is_active.is_(True),
        Product.seller.has(SellerProfile.status == SellerStatus.APPROVED),
    )
    rows = (
        db.query(Category, func.count(Product.id).label("product_count"))
        .outerjoin(Product, active_product_join)
        .filter(Category.is_active.is_(True))
        .group_by(Category.id)
        .order_by(Category.id.asc())
        .all()
    )
    return [
        CategoryOut(
            id=cat.id,
            name=cat.name,
            slug=cat.slug,
            description=cat.description,
            is_active=cat.is_active,
            product_count=count,
        )
        for cat, count in rows
    ]


def _public_products_query(db: Session):
    return (
        db.query(Product)
        .join(Product.category)
        .join(Product.seller)
        .filter(
            Product.is_active.is_(True),
            Category.is_active.is_(True),
            SellerProfile.status == SellerStatus.APPROVED,
        )
    )


def list_products(
    db: Session,
    *,
    search: str | None = None,
    category: str | None = None,
    seller_id: int | None = None,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
    in_stock: bool | None = None,
    sort: SortOption = "newest",
    page: int = 1,
    page_size: int = 20,
) -> ProductListResponse:
    query = _public_products_query(db)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Product.name.ilike(pattern),
                Product.description.ilike(pattern),
            )
        )

    if category and category.strip():
        cat_val = category.strip()
        if cat_val.isdigit():
            query = query.filter(Category.id == int(cat_val))
        else:
            query = query.filter(Category.slug == cat_val.lower())

    if seller_id is not None:
        query = query.filter(Product.seller_id == seller_id)

    if min_price is not None:
        query = query.filter(Product.price >= min_price)

    if max_price is not None:
        query = query.filter(Product.price <= max_price)

    if in_stock is True:
        query = query.filter(Product.stock > 0)
    elif in_stock is False:
        query = query.filter(Product.stock == 0)

    total = query.count()

    order_map = {
        "newest": (Product.created_at.desc(), Product.id.desc()),
        "price_asc": (Product.price.asc(), Product.id.asc()),
        "price_desc": (Product.price.desc(), Product.id.desc()),
        "name_asc": (Product.name.asc(), Product.id.asc()),
    }
    order_clauses = order_map[sort]

    items = (
        query.options(joinedload(Product.category), joinedload(Product.seller))
        .order_by(*order_clauses)
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
    stats_map = get_review_stats_map(db, [p.id for p in items])
    serialized = [
        ProductOut(
            id=p.id,
            seller_id=p.seller_id,
            category_id=p.category_id,
            name=p.name,
            description=p.description,
            price=p.price,
            stock=p.stock,
            image_url=p.image_url,
            is_active=p.is_active,
            created_at=p.created_at,
            category=CategorySummary.model_validate(p.category),
            seller=SellerSummary.model_validate(p.seller),
            average_rating=stats_map.get(p.id, (Decimal("0.0"), 0))[0],
            reviews_count=stats_map.get(p.id, (Decimal("0.0"), 0))[1],
        )
        for p in items
    ]

    return ProductListResponse(
        items=serialized,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_product(db: Session, product_id: int) -> ProductOut:
    product = (
        _public_products_query(db)
        .options(joinedload(Product.category), joinedload(Product.seller))
        .filter(Product.id == product_id)
        .first()
    )
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )
    avg, cnt = get_review_stats_map(db, [product.id]).get(product.id, (Decimal("0.0"), 0))
    return ProductOut(
        id=product.id,
        seller_id=product.seller_id,
        category_id=product.category_id,
        name=product.name,
        description=product.description,
        price=product.price,
        stock=product.stock,
        image_url=product.image_url,
        is_active=product.is_active,
        created_at=product.created_at,
        category=CategorySummary.model_validate(product.category),
        seller=SellerSummary.model_validate(product.seller),
        average_rating=avg,
        reviews_count=cnt,
    )
