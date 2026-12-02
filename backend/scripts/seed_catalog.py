from datetime import datetime, timezone
from decimal import Decimal

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import (Category, Product, SellerProfile, SellerStatus, User,
                        UserRole)

SELLERS = [
    {
        "email": "seller1@buybright.com",
        "full_name": "Northstar Goods Admin",
        "phone": "+91 98201 11101",
        "business_name": "Northstar Goods Co.",
        "description": "Independent consumer electronics and everyday tech merchant.",
    },
    {
        "email": "seller2@buybright.com",
        "full_name": "Metro Supply Admin",
        "phone": "+91 98201 11102",
        "business_name": "Metro Supply House",
        "description": "Home, kitchen, and personal care essentials retailer.",
    },
    {
        "email": "seller3@buybright.com",
        "full_name": "Everyday Essentials Admin",
        "phone": "+91 98201 11103",
        "business_name": "Everyday Essentials Retail",
        "description": "Apparel, sports gear, and stationery specialist.",
    },
]

CATEGORIES = [
    ("Electronics", "electronics", "Audio gear, smart devices, peripherals, and everyday tech."),
    ("Fashion", "fashion", "Everyday apparel, footwear, bags, and accessories."),
    ("Home & Kitchen", "home-kitchen", "Cookware, small appliances, lighting, and home organization."),
    ("Beauty & Personal Care", "beauty", "Skincare, grooming tools, and daily personal care."),
    ("Sports & Fitness", "sports", "Workout gear, yoga mats, hydration, and outdoor equipment."),
    ("Books & Stationery", "books", "Notebooks, desk organizers, study guides, and fiction."),
]

# 30 products (5 per category) with generic names, distributed across the 3 sellers
PRODUCTS = [
    # Electronics (5)
    ("electronics", 0, "Wireless Noise-Canceling Headphones", "Over-ear Bluetooth headphones with 30-hour battery life.", "4999.00", 25, "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80"),
    ("electronics", 0, "True Wireless Stereo Earbuds", "Compact charging case with low-latency Bluetooth 5.3.", "1499.00", 60, "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=600&auto=format&fit=crop&q=80"),
    ("electronics", 1, "AMOLED Fitness Smartwatch 44mm", "Heart-rate tracking, step counter, and 7-day battery.", "3499.00", 40, "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80"),
    ("electronics", 0, "Mechanical Compact Keyboard 75%", "Tactile switches with white backlight and USB-C cable.", "2799.00", 18, "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&auto=format&fit=crop&q=80"),
    ("electronics", 2, "Portable Waterproof Bluetooth Speaker", "12W stereo driver with IPX6 splash resistance.", "1999.00", 35, "https://images.unsplash.com/photo-1545454675-3531b543be5d?w=600&auto=format&fit=crop&q=80"),

    # Fashion (5)
    ("fashion", 2, "Slim Fit Stretch Indigo Denim Jeans", "Breathable cotton-elastane denim for everyday wear.", "1599.00", 50, "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=600&auto=format&fit=crop&q=80"),
    ("fashion", 2, "Heavyweight Cotton Pullover Hoodie", "Soft brushed fleece interior with adjustable drawstring hood.", "1299.00", 45, "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=600&auto=format&fit=crop&q=80"),
    ("fashion", 0, "Classic Oxford Cotton Casual Shirt", "Tailored regular fit button-down shirt in solid navy.", "1199.00", 32, "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=600&auto=format&fit=crop&q=80"),
    ("fashion", 2, "Canvas Everyday Laptop Backpack 22L", "Padded 15-inch laptop sleeve with water-resistant finish.", "1499.00", 28, "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&auto=format&fit=crop&q=80"),
    ("fashion", 1, "Polarized Classic Frame Sunglasses", "UV400 protective lenses with lightweight acetate frame.", "899.00", 70, "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=600&auto=format&fit=crop&q=80"),

    # Home & Kitchen (5)
    ("home-kitchen", 1, "Stainless Steel Electric Kettle 1.5L", "Auto shut-off rapid boil kettle with concealed heating element.", "1199.00", 42, "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=600&auto=format&fit=crop&q=80"),
    ("home-kitchen", 1, "Non-Stick Ceramic Frying Pan 28cm", "Induction-compatible forged aluminum skillet with glass lid.", "1399.00", 30, "https://images.unsplash.com/photo-1585515320310-259814833e62?w=600&auto=format&fit=crop&q=80"),
    ("home-kitchen", 1, "Digital Air Fryer 4.5L", "Adjustable temperature control and dishwasher-safe basket.", "4499.00", 15, "https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=600&auto=format&fit=crop&q=80"),
    ("home-kitchen", 0, "LED Dimmer Desk Lamp with USB Port", "Three color temperature modes and flexible gooseneck.", "999.00", 55, "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=600&auto=format&fit=crop&q=80"),
    ("home-kitchen", 1, "Airtight Glass Food Storage Set (6 Pcs)", "Borosilicate containers with snap-lock silicone lids.", "1249.00", 38, "https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?w=600&auto=format&fit=crop&q=80"),

    # Beauty & Personal Care (5)
    ("beauty", 1, "Hydrating Hyaluronic Face Serum 30ml", "Lightweight daily moisture serum for all skin types.", "549.00", 80, "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=600&auto=format&fit=crop&q=80"),
    ("beauty", 1, "Broad Spectrum Matte Sunscreen SPF 50", "Non-greasy water-resistant daily UV protection 50g.", "499.00", 90, "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=600&auto=format&fit=crop&q=80"),
    ("beauty", 0, "Cordless Beard & Hair Trimmer Kit", "Stainless steel blades with 90-minute runtime.", "1499.00", 33, "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=600&auto=format&fit=crop&q=80"),
    ("beauty", 1, "Botanical Gentle Foaming Face Wash 150ml", "Sulfate-free cleanser with green tea and chamomile.", "349.00", 65, "https://images.unsplash.com/photo-1556228578-0d85b1a4d571?w=600&auto=format&fit=crop&q=80"),
    ("beauty", 2, "Ionic Compact Travel Hair Dryer 1600W", "Foldable handle with two heat settings and cool shot.", "1299.00", 24, "https://images.unsplash.com/photo-1522338242992-e1a54906a8da?w=600&auto=format&fit=crop&q=80"),

    # Sports & Fitness (5)
    ("sports", 2, "Lightweight Road Running Shoes", "Cushioned EVA midsole with breathable mesh upper.", "2499.00", 40, "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&auto=format&fit=crop&q=80"),
    ("sports", 2, "Non-Slip TPE Yoga & Exercise Mat 6mm", "Includes carry strap for home workouts and studio sessions.", "799.00", 55, "https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&auto=format&fit=crop&q=80"),
    ("sports", 2, "Adjustable Dumbbell Pair (10kg Total)", "Cast iron plates with textured grip handles and spinlocks.", "1899.00", 20, "https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&auto=format&fit=crop&q=80"),
    ("sports", 1, "Insulated Stainless Steel Water Bottle 1L", "Double-wall vacuum flask keeps drinks cold for 24 hours.", "649.00", 75, "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600&auto=format&fit=crop&q=80"),
    ("sports", 2, "Fabric Resistance Bands Set (3 Levels)", "Light, medium, and heavy loop bands for strength training.", "599.00", 60, "https://images.unsplash.com/photo-1598289431512-b97b0917affc?w=600&auto=format&fit=crop&q=80"),

    # Books & Stationery (5)
    ("books", 2, "Hardcover Dot-Grid Journal A5 (200 Pages)", "120gsm acid-free paper with ribbon bookmark.", "399.00", 95, "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80"),
    ("books", 2, "Clean Software Architecture Handbook", "Practical guide to modular systems and backend design.", "699.00", 35, "https://images.unsplash.com/photo-1512820790803-83ca734da794?w=600&auto=format&fit=crop&q=80"),
    ("books", 0, "Mesh Metal Desk Organizer Tray", "Five-compartment caddy for pens, sticky notes, and cables.", "449.00", 48, "https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=600&auto=format&fit=crop&q=80"),
    ("books", 2, "Fine-Tip Gel Pen Pack (12 Colors)", "Quick-dry 0.5mm ink pens for study notes and planning.", "299.00", 120, "https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?w=600&auto=format&fit=crop&q=80"),
    ("books", 1, "Modern Short Stories Anthology (Paperback)", "Collection of 18 contemporary short fiction stories.", "349.00", 40, "https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=600&auto=format&fit=crop&q=80"),
]


def seed() -> None:
    now = datetime.now(timezone.utc)
    default_pw_hash = hash_password("SellerPass123!")

    with SessionLocal() as db:
        # 0. Seed 1 demo customer account for local testing
        demo_customer = db.query(User).filter(User.email == "customer@buybright.com").first()
        if demo_customer is None:
            db.add(
                User(
                    email="customer@buybright.com",
                    password_hash=hash_password("CustomerPass123!"),
                    full_name="BuyBright Demo Customer",
                    phone="+91 98201 11100",
                    role=UserRole.CUSTOMER,
                    is_active=True,
                )
            )
            db.flush()

        # 1. Seed 3 approved sellers
        seller_profiles: list[SellerProfile] = []
        for s in SELLERS:
            user = db.query(User).filter(User.email == s["email"]).first()
            if user is None:
                user = User(
                    email=s["email"],
                    password_hash=default_pw_hash,
                    full_name=s["full_name"],
                    phone=s["phone"],
                    role=UserRole.SELLER,
                    is_active=True,
                )
                db.add(user)
                db.flush()

            profile = db.query(SellerProfile).filter(SellerProfile.user_id == user.id).first()
            if profile is None:
                profile = SellerProfile(
                    user_id=user.id,
                    business_name=s["business_name"],
                    contact_phone=s["phone"],
                    description=s["description"],
                    status=SellerStatus.APPROVED,
                    approved_at=now,
                )
                db.add(profile)
                db.flush()
            seller_profiles.append(profile)

        # 2. Seed 6 categories
        category_map: dict[str, Category] = {}
        for name, slug, desc in CATEGORIES:
            cat = db.query(Category).filter(Category.slug == slug).first()
            if cat is None:
                cat = Category(name=name, slug=slug, description=desc, is_active=True)
                db.add(cat)
                db.flush()
            category_map[slug] = cat

        # 3. Seed 30 products
        inserted = 0
        for slug, seller_idx, name, desc, price_str, stock, image_url in PRODUCTS:
            seller = seller_profiles[seller_idx]
            cat = category_map[slug]
            exists = (
                db.query(Product)
                .filter(Product.seller_id == seller.id, Product.name == name)
                .first()
            )
            if exists is None:
                db.add(
                    Product(
                        seller_id=seller.id,
                        category_id=cat.id,
                        name=name,
                        description=desc,
                        price=Decimal(price_str),
                        stock=stock,
                        image_url=image_url,
                        is_active=True,
                    )
                )
                inserted += 1

        db.commit()
    print(f"Catalogue seeded: {len(seller_profiles)} sellers, {len(category_map)} categories, {inserted} new products inserted.")


if __name__ == "__main__":
    seed()
