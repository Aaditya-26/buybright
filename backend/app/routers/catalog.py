from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.deps import get_db
from app.schemas.catalog import CategoryOut, ProductListResponse, ProductOut
from app.services import catalog_service

router = APIRouter(tags=["Catalogue"])


@router.get("/categories", response_model=list[CategoryOut])
def get_categories(db: Session = Depends(get_db)):
    return catalog_service.list_categories(db)


@router.get("/products", response_model=ProductListResponse)
def get_products(
    search: str | None = Query(default=None, description="Search by product name or description"),
    category: str | None = Query(default=None, description="Filter by category slug or ID"),
    seller_id: int | None = Query(default=None, description="Filter by seller ID"),
    min_price: Decimal | None = Query(default=None, ge=0, description="Minimum price"),
    max_price: Decimal | None = Query(default=None, ge=0, description="Maximum price"),
    in_stock: bool | None = Query(default=None, description="Filter by stock availability"),
    sort: Literal["newest", "price_asc", "price_desc", "name_asc"] = Query(
        default="newest", description="Sort order"
    ),
    page: int = Query(default=1, ge=1, description="Page number"),
    page_size: int = Query(default=20, ge=1, le=100, description="Items per page"),
    db: Session = Depends(get_db),
):
    return catalog_service.list_products(
        db,
        search=search,
        category=category,
        seller_id=seller_id,
        min_price=min_price,
        max_price=max_price,
        in_stock=in_stock,
        sort=sort,
        page=page,
        page_size=page_size,
    )


@router.get("/products/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db)):
    return catalog_service.get_product(db, product_id)
