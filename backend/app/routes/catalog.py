"""Public and user fashion catalog, preferences, wishlist, likes, and recommendations."""

import json
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.security import get_current_user, get_optional_user
from app.ml.capsule_engine import recommend_products_ml
from app.models.schemas import UserPreferencesPayload
from database.db import get_connection

router = APIRouter()


def _hydrate_products(rows: List[Any], user_id: Optional[int]) -> List[Dict[str, Any]]:
    with get_connection() as conn:
        likes_map = {
            r["product_id"]: r["cnt"]
            for r in conn.execute(
                "SELECT product_id, COUNT(*) AS cnt FROM product_likes GROUP BY product_id"
            ).fetchall()
        }
        wish_map = {
            r["product_id"]: r["cnt"]
            for r in conn.execute(
                "SELECT product_id, COUNT(*) AS cnt FROM wishlist_items GROUP BY product_id"
            ).fetchall()
        }
        user_likes = set()
        user_wish = set()
        if user_id:
            user_likes = {
                r["product_id"]
                for r in conn.execute(
                    "SELECT product_id FROM product_likes WHERE user_id = ?", (user_id,)
                ).fetchall()
            }
            user_wish = {
                r["product_id"]
                for r in conn.execute(
                    "SELECT product_id FROM wishlist_items WHERE user_id = ?", (user_id,)
                ).fetchall()
            }

    results = []
    for row in rows:
        item = dict(row)
        item["in_stock"] = bool(item["in_stock"])
        item["likes_count"] = likes_map.get(item["id"], 0)
        item["wishlist_count"] = wish_map.get(item["id"], 0)
        item["is_liked"] = item["id"] in user_likes
        item["is_wishlisted"] = item["id"] in user_wish
        results.append(item)
    return results


@router.get("/products/attributes")
async def list_public_attributes() -> Dict[str, List[str]]:
    """Return active fashion categories, colors, styles, and occasions."""
    grouped: Dict[str, List[str]] = {"category": [], "color": [], "style": [], "occasion": []}
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT attr_type, value FROM fashion_attributes ORDER BY attr_type, value"
        ).fetchall()
    for row in rows:
        grouped.setdefault(row["attr_type"], []).append(row["value"])
    return grouped


@router.get("/products")
async def list_products(
    category: Optional[str] = Query(default=None),
    color: Optional[str] = Query(default=None),
    style: Optional[str] = Query(default=None),
    occasion: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    min_price: Optional[float] = Query(default=None),
    max_price: Optional[float] = Query(default=None),
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_user),
) -> Dict[str, Any]:
    """List and filter fashion products from SQLite."""
    clauses = ["1=1"]
    params: List[Any] = []

    if category and category.lower() != "all":
        clauses.append("LOWER(category) = LOWER(?)")
        params.append(category.strip())
    if color and color.lower() != "all":
        clauses.append("LOWER(color) = LOWER(?)")
        params.append(color.strip())
    if style and style.lower() != "all":
        clauses.append("LOWER(style) = LOWER(?)")
        params.append(style.strip())
    if occasion and occasion.lower() != "all":
        clauses.append("LOWER(occasion) = LOWER(?)")
        params.append(occasion.strip())
    if min_price is not None:
        clauses.append("price >= ?")
        params.append(min_price)
    if max_price is not None:
        clauses.append("price <= ?")
        params.append(max_price)
    if search and search.strip():
        like = f"%{search.strip()}%"
        clauses.append("(title LIKE ? OR brand LIKE ? OR fabric LIKE ? OR description LIKE ?)")
        params.extend([like, like, like, like])

    sql = f"SELECT * FROM products WHERE {' AND '.join(clauses)} ORDER BY id DESC"
    with get_connection() as conn:
        rows = conn.execute(sql, params).fetchall()

    uid = current_user["id"] if current_user else None
    items = _hydrate_products(rows, uid)
    return {"items": items, "total": len(items)}


@router.post("/products/{product_id}/like")
async def toggle_product_like(
    product_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Toggle like state for a product."""
    with get_connection() as conn:
        prod = conn.execute("SELECT id FROM products WHERE id = ?", (product_id,)).fetchone()
        if not prod:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
        existing = conn.execute(
            "SELECT id FROM product_likes WHERE user_id = ? AND product_id = ?",
            (current_user["id"], product_id),
        ).fetchone()
        if existing:
            conn.execute("DELETE FROM product_likes WHERE id = ?", (existing["id"],))
            liked = False
        else:
            conn.execute(
                "INSERT INTO product_likes (user_id, product_id) VALUES (?, ?)",
                (current_user["id"], product_id),
            )
            liked = True
        conn.commit()
        count = conn.execute(
            "SELECT COUNT(*) FROM product_likes WHERE product_id = ?", (product_id,)
        ).fetchone()[0]
    return {"product_id": product_id, "is_liked": liked, "likes_count": count}


@router.get("/wishlist")
async def get_wishlist(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    """Return authenticated user's persistent wishlist products."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT p.*
            FROM wishlist_items w
            JOIN products p ON p.id = w.product_id
            WHERE w.user_id = ?
            ORDER BY w.created_at DESC
            """,
            (current_user["id"],),
        ).fetchall()
    items = _hydrate_products(rows, current_user["id"])
    return {"items": items, "total": len(items)}


@router.post("/wishlist/{product_id}")
async def toggle_wishlist_item(
    product_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Toggle wishlist item in SQLite."""
    with get_connection() as conn:
        prod = conn.execute("SELECT id FROM products WHERE id = ?", (product_id,)).fetchone()
        if not prod:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
        existing = conn.execute(
            "SELECT id FROM wishlist_items WHERE user_id = ? AND product_id = ?",
            (current_user["id"], product_id),
        ).fetchone()
        if existing:
            conn.execute("DELETE FROM wishlist_items WHERE id = ?", (existing["id"],))
            wishlisted = False
        else:
            conn.execute(
                "INSERT INTO wishlist_items (user_id, product_id) VALUES (?, ?)",
                (current_user["id"], product_id),
            )
            wishlisted = True
        conn.commit()
    return {"product_id": product_id, "is_wishlisted": wishlisted}


@router.get("/preferences")
async def get_preferences(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    """Fetch user style preferences."""
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM user_preferences WHERE user_id = ?", (current_user["id"],)
        ).fetchone()
    if not row:
        return UserPreferencesPayload().model_dump()
    return {
        "preferred_styles": json.loads(row["preferred_styles"]),
        "preferred_colors": json.loads(row["preferred_colors"]),
        "preferred_occasions": json.loads(row["preferred_occasions"]),
        "budget_min": row["budget_min"],
        "budget_max": row["budget_max"],
        "climate": row["climate"],
        "updated_at": row["updated_at"],
    }


@router.put("/preferences")
async def update_preferences(
    payload: UserPreferencesPayload,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Save user style preferences to SQLite."""
    if payload.budget_min > payload.budget_max:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Minimum budget cannot exceed maximum budget.",
        )
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO user_preferences (
                user_id, preferred_styles, preferred_colors, preferred_occasions,
                budget_min, budget_max, climate, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                preferred_styles = excluded.preferred_styles,
                preferred_colors = excluded.preferred_colors,
                preferred_occasions = excluded.preferred_occasions,
                budget_min = excluded.budget_min,
                budget_max = excluded.budget_max,
                climate = excluded.climate,
                updated_at = CURRENT_TIMESTAMP
            """,
            (
                current_user["id"],
                json.dumps(payload.preferred_styles),
                json.dumps(payload.preferred_colors),
                json.dumps(payload.preferred_occasions),
                payload.budget_min,
                payload.budget_max,
                payload.climate,
            ),
        )
        conn.commit()
    return {"status": "saved", **payload.model_dump()}


@router.get("/recommendations")
async def generate_recommendations(
    occasion: Optional[str] = Query(default=None),
    max_price: Optional[float] = Query(default=None),
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_user),
) -> Dict[str, Any]:
    """Generate personalized recommendations grounded in SQLite preferences & catalog and log activity."""
    uid = current_user["id"] if current_user else None
    prefs = None
    with get_connection() as conn:
        if uid:
            pref_row = conn.execute(
                "SELECT * FROM user_preferences WHERE user_id = ?", (uid,)
            ).fetchone()
            if pref_row:
                prefs = {
                    "styles": json.loads(pref_row["preferred_styles"]),
                    "colors": json.loads(pref_row["preferred_colors"]),
                    "occasions": json.loads(pref_row["preferred_occasions"]),
                    "budget_min": pref_row["budget_min"],
                    "budget_max": pref_row["budget_max"],
                }
        rows = conn.execute("SELECT * FROM products WHERE in_stock = 1").fetchall()

    products = _hydrate_products(rows, uid)
    top = recommend_products_ml(
        products=products,
        preferences=prefs,
        occasion=occasion,
        max_price=max_price,
        top_n=4,
    )

    if top:
        with get_connection() as conn:
            conn.execute(
                """
                INSERT INTO recommendation_logs (user_id, query_context, recommended_product_ids, source)
                VALUES (?, ?, ?, 'catalog')
                """,
                (
                    uid,
                    f"occasion={occasion or 'any'}, max_price={max_price or 'any'}",
                    json.dumps([p["id"] for p in top]),
                ),
            )
            conn.commit()

    return {"items": top, "total": len(top)}
