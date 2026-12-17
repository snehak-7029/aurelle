"""Idempotent database seed script for initial Admin account, attributes, and products."""

import os
import bcrypt
from dotenv import load_dotenv

from database.db import get_connection, init_database

load_dotenv()

DEMO_ADMIN_PASSWORD = "Aurelle@Admin2026!"

INITIAL_ATTRIBUTES = {
    "category": ["Outerwear", "Tailoring", "Minimalist", "Knitwear", "Essentials", "Accessories"],
    "color": ["Camel", "Charcoal", "Ivory", "Burgundy", "Oatmeal", "Terracotta", "Rosewood", "Indigo"],
    "style": ["Quiet Luxury", "Minimalist", "Classic Tailored", "Editorial", "Smart Casual"],
    "occasion": ["Workwear", "Evening", "Weekend", "Travel Capsule", "Studio & Gallery"],
}

INITIAL_PRODUCTS = [
    {
        "title": "Belted Camel Wool Wrap Coat",
        "brand": "AURELLE ATELIER",
        "category": "Outerwear",
        "color": "Camel",
        "style": "Quiet Luxury",
        "occasion": "Workwear",
        "season": "Autumn / Winter",
        "fabric": "Double-Faced Virgin Wool",
        "price": 12999.0,
        "image_url": "https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=900&q=85",
        "tag": "Signature Piece",
        "description": "Architectural wrap silhouette crafted in warm camel virgin wool with a self-tie waist belt.",
    },
    {
        "title": "Checked Tailored Wool Overcoat",
        "brand": "MAISON AURELLE",
        "category": "Tailoring",
        "color": "Charcoal",
        "style": "Classic Tailored",
        "occasion": "Workwear",
        "season": "Autumn / Winter",
        "fabric": "Brushed Herringbone Wool",
        "price": 11499.0,
        "image_url": "https://images.unsplash.com/photo-1485968579580-b6d095142e6e?auto=format&fit=crop&w=900&q=85",
        "tag": "Editorial Edit",
        "description": "Structured double-breasted tailored coat in deep check wool built for crisp winter layering.",
    },
    {
        "title": "Sculpted Shoulder Tank & Straight Denim",
        "brand": "AURELLE STUDIO",
        "category": "Minimalist",
        "color": "Ivory",
        "style": "Minimalist",
        "occasion": "Studio & Gallery",
        "season": "Spring / Summer",
        "fabric": "Organic Pima Cotton & Rigid Denim",
        "price": 5499.0,
        "image_url": "https://images.unsplash.com/photo-1598554747436-c9293d6a588f?auto=format&fit=crop&w=900&q=85",
        "tag": "Studio Look",
        "description": "Crisp ivory padded-shoulder sleeveless top paired with raw-hem straight indigo denim.",
    },
    {
        "title": "Oatmeal Open-Knit Fringed Poncho",
        "brand": "NORDIC LOOM",
        "category": "Knitwear",
        "color": "Oatmeal",
        "style": "Quiet Luxury",
        "occasion": "Weekend",
        "season": "Transitional",
        "fabric": "Organic Cotton Bouclé Knit",
        "price": 4499.0,
        "image_url": "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=900&q=85",
        "tag": "Capsule Layer",
        "description": "Breathable open-gauge oatmeal knit poncho with subtle artisan fringe detailing.",
    },
    {
        "title": "Terracotta Matte Bomber Jacket",
        "brand": "AURELLE ARCHIVE",
        "category": "Outerwear",
        "color": "Terracotta",
        "style": "Smart Casual",
        "occasion": "Travel Capsule",
        "season": "Transitional",
        "fabric": "Matte Technical Twill",
        "price": 6999.0,
        "image_url": "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=85",
        "tag": "Clean Utility",
        "description": "Lightweight matte-finish cropped bomber with ribbed trims for effortless capsule travel.",
    },
    {
        "title": "Rosewood Utility Draped Trousers",
        "brand": "AURELLE STUDIO",
        "category": "Essentials",
        "color": "Rosewood",
        "style": "Minimalist",
        "occasion": "Weekend",
        "season": "All-Season",
        "fabric": "Tencel Twill Drape",
        "price": 3999.0,
        "image_url": "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=85",
        "tag": "Fluid Tailoring",
        "description": "High-rise relaxed tapered trousers in muted rosewood twill with architectural utility pockets.",
    },
    {
        "title": "Structured Calfskin Top-Handle Bag",
        "brand": "MAISON AURELLE",
        "category": "Accessories",
        "color": "Burgundy",
        "style": "Editorial",
        "occasion": "Evening",
        "season": "All-Season",
        "fabric": "Full-Grain Box Calfskin",
        "price": 14999.0,
        "image_url": "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=85",
        "tag": "Collector Piece",
        "description": "Architectural top-handle leather handbag with brushed silver lock hardware.",
    },
]


def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def seed_admin_account() -> None:
    """Seed the initial Admin account securely from environment variables."""
    app_env = os.getenv("APP_ENV", "development").lower()
    admin_email = os.getenv("ADMIN_EMAIL", "admin@aurelle.com").strip().lower()
    admin_password = os.getenv("ADMIN_PASSWORD", DEMO_ADMIN_PASSWORD)
    admin_name = os.getenv("ADMIN_NAME", "AURELLE Administrator").strip()

    if app_env == "production" and admin_password == DEMO_ADMIN_PASSWORD:
        raise RuntimeError(
            "Security error: ADMIN_PASSWORD must be changed from the development demo password in production."
        )

    is_demo = 1 if admin_password == DEMO_ADMIN_PASSWORD else 0
    pw_hash = hash_password(admin_password)

    with get_connection() as conn:
        existing = conn.execute(
            "SELECT id, role FROM users WHERE email = ?",
            (admin_email,),
        ).fetchone()

        if existing is None:
            conn.execute(
                """
                INSERT INTO users (full_name, email, password_hash, role, is_active, must_change_password)
                VALUES (?, ?, ?, 'admin', 1, ?)
                """,
                (admin_name, admin_email, pw_hash, is_demo),
            )
            conn.commit()


def seed_attributes() -> None:
    """Seed baseline fashion taxonomy attributes when empty."""
    with get_connection() as conn:
        count = conn.execute("SELECT COUNT(*) FROM fashion_attributes").fetchone()[0]
        if count > 0:
            return
        for attr_type, values in INITIAL_ATTRIBUTES.items():
            for value in values:
                conn.execute(
                    "INSERT OR IGNORE INTO fashion_attributes (attr_type, value) VALUES (?, ?)",
                    (attr_type, value),
                )
        conn.commit()


def seed_products() -> None:
    """Seed initial fashion catalog products when the products table is empty."""
    with get_connection() as conn:
        count = conn.execute("SELECT COUNT(*) FROM products").fetchone()[0]
        if count > 0:
            return
        for item in INITIAL_PRODUCTS:
            conn.execute(
                """
                INSERT INTO products (
                    title, brand, category, color, style, occasion,
                    season, fabric, price, image_url, tag, description, in_stock
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                """,
                (
                    item["title"],
                    item["brand"],
                    item["category"],
                    item["color"],
                    item["style"],
                    item["occasion"],
                    item["season"],
                    item["fabric"],
                    item["price"],
                    item["image_url"],
                    item["tag"],
                    item["description"],
                ),
            )
        conn.commit()


def seed_database() -> None:
    """Initialize schema and run all idempotent seeds."""
    init_database()
    seed_admin_account()
    seed_attributes()
    seed_products()


if __name__ == "__main__":
    seed_database()
    print("AURELLE database initialized and seeded successfully.")
