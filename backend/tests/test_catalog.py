from decimal import Decimal

from app.core.security import hash_password
from app.models import (Category, Product, SellerProfile, SellerStatus, User,
                        UserRole)


def _create_seller(db, email: str, business_name: str, status: SellerStatus = SellerStatus.APPROVED) -> SellerProfile:
    user = User(
        email=email,
        password_hash=hash_password("SellerPass123!"),
        full_name=business_name,
        role=UserRole.SELLER,
        is_active=True,
    )
    db.add(user)
    db.flush()
    profile = SellerProfile(
        user_id=user.id,
        business_name=business_name,
        status=status,
    )
    db.add(profile)
    db.flush()
    return profile


def _create_category(db, name: str, slug: str, is_active: bool = True) -> Category:
    cat = Category(name=name, slug=slug, description=f"{name} goods", is_active=is_active)
    db.add(cat)
    db.flush()
    return cat


def _create_product(
    db,
    seller: SellerProfile,
    category: Category,
    name: str,
    price: str,
    stock: int = 10,
    description: str = "Quality item",
    is_active: bool = True,
) -> Product:
    prod = Product(
        seller_id=seller.id,
        category_id=category.id,
        name=name,
        description=description,
        price=Decimal(price),
        stock=stock,
        image_url="https://example.com/item.jpg",
        is_active=is_active,
    )
    db.add(prod)
    db.flush()
    return prod


def test_list_categories_counts_only_active_approved_products(client, db):
    approved = _create_seller(db, "cat_approved@buybright.com", "Approved Shop", SellerStatus.APPROVED)
    pending = _create_seller(db, "cat_pending@buybright.com", "Pending Shop", SellerStatus.PENDING)

    electronics = _create_category(db, "Electronics", "electronics")
    fashion = _create_category(db, "Fashion", "fashion")
    _create_category(db, "Hidden", "hidden", is_active=False)

    _create_product(db, approved, electronics, "USB-C Hub", "999.00", stock=5)
    _create_product(db, approved, electronics, "Old Adapter", "499.00", stock=5, is_active=False)
    _create_product(db, pending, electronics, "Pending Item", "799.00", stock=5)
    _create_product(db, approved, fashion, "Cotton Tee", "499.00", stock=12)

    res = client.get("/categories")
    assert res.status_code == 200
    data = res.json()
    slugs = [c["slug"] for c in data]
    assert slugs == ["electronics", "fashion"]
    assert data[0]["product_count"] == 1
    assert data[1]["product_count"] == 1


def test_list_products_search_filter_sort_and_pagination(client, db):
    s1 = _create_seller(db, "s1@buybright.com", "Seller One")
    s2 = _create_seller(db, "s2@buybright.com", "Seller Two")
    pending = _create_seller(db, "s3@buybright.com", "Pending Seller", SellerStatus.PENDING)

    elec = _create_category(db, "Electronics", "electronics")
    books = _create_category(db, "Books", "books")

    _create_product(db, s1, elec, "Alpha Wireless Mouse", "799.00", stock=10, description="Ergonomic mouse")
    _create_product(db, s2, elec, "Beta Mechanical Keyboard", "2499.00", stock=0, description="Backlit keyboard")
    _create_product(db, s1, books, "Gamma Notebook", "299.00", stock=20, description="Dot grid journal")
    _create_product(db, pending, elec, "Hidden Pending Mouse", "199.00", stock=5)

    # All public products (excludes pending seller)
    r_all = client.get("/products")
    assert r_all.status_code == 200
    body = r_all.json()
    assert body["total"] == 3
    assert len(body["items"]) == 3

    # Search by name/description (case-insensitive)
    r_search = client.get("/products", params={"search": "keyboard"})
    assert r_search.status_code == 200
    assert r_search.json()["total"] == 1
    assert r_search.json()["items"][0]["name"] == "Beta Mechanical Keyboard"

    # Category + in_stock + price range filter
    r_filter = client.get(
        "/products",
        params={"category": "electronics", "in_stock": "true", "min_price": "500", "max_price": "1000"},
    )
    assert r_filter.status_code == 200
    assert r_filter.json()["total"] == 1
    assert r_filter.json()["items"][0]["name"] == "Alpha Wireless Mouse"

    # Seller filter
    r_seller = client.get("/products", params={"seller_id": s1.id})
    assert r_seller.status_code == 200
    assert r_seller.json()["total"] == 2

    # Sort price_asc
    r_sort = client.get("/products", params={"sort": "price_asc"})
    assert r_sort.status_code == 200
    names = [item["name"] for item in r_sort.json()["items"]]
    assert names == ["Gamma Notebook", "Alpha Wireless Mouse", "Beta Mechanical Keyboard"]

    # Pagination
    r_page = client.get("/products", params={"sort": "name_asc", "page": 2, "page_size": 2})
    assert r_page.status_code == 200
    p_body = r_page.json()
    assert p_body["total"] == 3
    assert p_body["total_pages"] == 2
    assert p_body["page"] == 2
    assert len(p_body["items"]) == 1
    assert p_body["items"][0]["name"] == "Gamma Notebook"


def test_get_product_detail_and_404_rules(client, db):
    approved = _create_seller(db, "det_ok@buybright.com", "Detail Seller")
    pending = _create_seller(db, "det_pend@buybright.com", "Pending Detail", SellerStatus.PENDING)
    cat = _create_category(db, "Home & Kitchen", "home-kitchen")

    p_ok = _create_product(db, approved, cat, "Steel Kettle", "1199.00", stock=8)
    p_inactive = _create_product(db, approved, cat, "Archived Kettle", "999.00", stock=8, is_active=False)
    p_pending = _create_product(db, pending, cat, "Pending Kettle", "899.00", stock=8)

    r_ok = client.get(f"/products/{p_ok.id}")
    assert r_ok.status_code == 200
    payload = r_ok.json()
    assert payload["name"] == "Steel Kettle"
    assert payload["category"]["slug"] == "home-kitchen"
    assert payload["seller"]["business_name"] == "Detail Seller"

    assert client.get(f"/products/{p_inactive.id}").status_code == 404
    assert client.get(f"/products/{p_pending.id}").status_code == 404
    assert client.get("/products/999999").status_code == 404
