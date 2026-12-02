"""Seed default BuyBright Seller Plans, Prime Plans, and Promo Coupons idempotently."""
from decimal import Decimal

from app.core.database import SessionLocal
from app.models import Coupon, PrimePlan, SellerPlan


def seed_plans() -> None:
    db = SessionLocal()
    try:
        seller_plans = [
            {
                "name": "Starter Seller",
                "slug": "starter",
                "monthly_price": Decimal("0.00"),
                "commission_percent": Decimal("5.00"),
                "max_products": 50,
                "description": "Free tier for new marketplace sellers with standard 5% platform fee.",
            },
            {
                "name": "Growth Seller Pro",
                "slug": "growth-pro",
                "monthly_price": Decimal("499.00"),
                "commission_percent": Decimal("3.00"),
                "max_products": 500,
                "description": "Reduced 3% commission rate and expanded catalogue quota.",
            },
            {
                "name": "Enterprise Partner",
                "slug": "enterprise",
                "monthly_price": Decimal("1499.00"),
                "commission_percent": Decimal("2.00"),
                "max_products": 5000,
                "description": "Lowest 2% commission rate for high-volume verified brands.",
            },
        ]
        for sp in seller_plans:
            existing = db.query(SellerPlan).filter(SellerPlan.slug == sp["slug"]).first()
            if not existing:
                db.add(SellerPlan(**sp, is_active=True))

        prime_plans = [
            {
                "name": "BuyBright Prime Monthly",
                "slug": "prime-monthly",
                "price": Decimal("149.00"),
                "duration_days": 30,
                "free_delivery": True,
                "bonus_points_multiplier": 2,
                "description": "Zero delivery fee across all sellers + 2x Bright Points on every order.",
            },
            {
                "name": "BuyBright Prime Annual",
                "slug": "prime-annual",
                "price": Decimal("999.00"),
                "duration_days": 365,
                "free_delivery": True,
                "bonus_points_multiplier": 3,
                "description": "Year-round free delivery across all sellers + 3x Bright Points rewards.",
            },
        ]
        for pp in prime_plans:
            existing = db.query(PrimePlan).filter(PrimePlan.slug == pp["slug"]).first()
            if not existing:
                db.add(PrimePlan(**pp, is_active=True))

        coupons = [
            {
                "code": "BUYBRIGHT50",
                "description": "Flat INR 50 off on orders of INR 500 or more",
                "discount_type": "flat",
                "discount_value": Decimal("50.00"),
                "min_order_amount": Decimal("500.00"),
                "max_discount_amount": Decimal("50.00"),
            },
            {
                "code": "WELCOME10",
                "description": "10% off up to INR 200 on orders of INR 300 or more",
                "discount_type": "percent",
                "discount_value": Decimal("10.00"),
                "min_order_amount": Decimal("300.00"),
                "max_discount_amount": Decimal("200.00"),
            },
        ]
        for cp in coupons:
            existing = db.query(Coupon).filter(Coupon.code == cp["code"]).first()
            if not existing:
                db.add(Coupon(**cp, is_active=True))

        db.commit()
        print("Seeded SellerPlans, PrimePlans, and Coupons successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    seed_plans()
