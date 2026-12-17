"""ML Capsule Wardrobe & User Analytics endpoints powered by Scikit-learn & SQLAlchemy ORM."""

from datetime import datetime, timezone
import json
from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.security import get_current_user
from app.ml.capsule_engine import generate_capsule_wardrobe
from app.models.orm import RecommendationLogORM, SavedCapsuleORM, get_orm_session
from database.db import get_connection

router = APIRouter()


class CapsuleGenerateRequest(BaseModel):
    name: str = Field(default="Seasonal Capsule Edit", min_length=2, max_length=120)
    occasion: str = Field(default="All", max_length=60)
    season: str = Field(default="All-Season", max_length=60)
    budget_max: Optional[float] = Field(default=None, gt=0, le=500000)
    capsule_size: int = Field(default=5, ge=3, le=8)


@router.post("/capsule/generate", status_code=status.HTTP_201_CREATED)
async def create_ml_capsule(
    payload: CapsuleGenerateRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Generate and persist an ML Capsule Wardrobe with outfit combinations."""
    with get_connection() as conn:
        products = [dict(r) for r in conn.execute("SELECT * FROM products WHERE in_stock = 1").fetchall()]
        pref_row = conn.execute(
            "SELECT * FROM user_preferences WHERE user_id = ?",
            (current_user["id"],),
        ).fetchone()

    prefs = None
    if pref_row:
        prefs = {
            "styles": json.loads(pref_row["preferred_styles"]),
            "colors": json.loads(pref_row["preferred_colors"]),
            "occasions": json.loads(pref_row["preferred_occasions"]),
            "budget_min": pref_row["budget_min"],
            "budget_max": pref_row["budget_max"],
        }

    result = generate_capsule_wardrobe(
        products=products,
        preferences=prefs,
        occasion=payload.occasion,
        season=payload.season,
        budget_max=payload.budget_max,
        capsule_size=payload.capsule_size,
    )

    product_ids = [item["id"] for item in result["items"]]
    now_iso = datetime.now(timezone.utc).isoformat()

    with get_orm_session() as session:
        capsule = SavedCapsuleORM(
            user_id=current_user["id"],
            name=payload.name.strip(),
            occasion=payload.occasion,
            season=payload.season,
            budget_max=payload.budget_max or (prefs["budget_max"] if prefs else 15000),
            product_ids=json.dumps(product_ids),
            outfits_json=json.dumps(result["outfits"]),
            cohesion_score=result["cohesion_score"],
            created_at=now_iso,
        )
        session.add(capsule)
        session.add(
            RecommendationLogORM(
                user_id=current_user["id"],
                query_context=f"capsule occasion={payload.occasion}, season={payload.season}",
                recommended_product_ids=json.dumps(product_ids),
                source="capsule",
                created_at=now_iso,
            )
        )
        session.commit()
        session.refresh(capsule)
        capsule_id = capsule.id

    return {
        "capsule": {
            "id": capsule_id,
            "name": payload.name.strip(),
            "occasion": payload.occasion,
            "season": payload.season,
            "cohesion_score": result["cohesion_score"],
            "total_price": result["total_price"],
            "items": result["items"],
            "outfits": result["outfits"],
            "created_at": now_iso,
        }
    }


@router.get("/capsule/saved")
async def list_saved_capsules(
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Return user's saved ML capsules hydrated with real SQLite products."""
    with get_orm_session() as session:
        rows = (
            session.query(SavedCapsuleORM)
            .filter(SavedCapsuleORM.user_id == current_user["id"])
            .order_by(SavedCapsuleORM.id.desc())
            .all()
        )
        capsule_list = [
            {
                "id": r.id,
                "name": r.name,
                "occasion": r.occasion,
                "season": r.season,
                "budget_max": r.budget_max,
                "product_ids": json.loads(r.product_ids),
                "outfits": json.loads(r.outfits_json),
                "cohesion_score": r.cohesion_score,
                "created_at": r.created_at,
            }
            for r in rows
        ]

    with get_connection() as conn:
        prod_map = {
            r["id"]: dict(r)
            for r in conn.execute("SELECT * FROM products").fetchall()
        }

    for cap in capsule_list:
        cap["items"] = [prod_map[pid] for pid in cap["product_ids"] if pid in prod_map]
        cap["total_price"] = round(sum(i["price"] for i in cap["items"]), 2)

    return {"capsules": capsule_list}


@router.delete("/capsule/{capsule_id}")
async def delete_saved_capsule(
    capsule_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, str]:
    """Delete a saved capsule wardrobe."""
    with get_orm_session() as session:
        cap = (
            session.query(SavedCapsuleORM)
            .filter(SavedCapsuleORM.id == capsule_id, SavedCapsuleORM.user_id == current_user["id"])
            .first()
        )
        if not cap:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Capsule not found.")
        session.delete(cap)
        session.commit()
    return {"status": "deleted"}


@router.get("/analytics/user")
async def get_user_analytics(
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Compute real SQLite analytics for the authenticated user's wardrobe & activity."""
    uid = current_user["id"]
    with get_connection() as conn:
        wish_prods = [
            dict(r)
            for r in conn.execute(
                """
                SELECT p.* FROM wishlist_items w
                JOIN products p ON p.id = w.product_id
                WHERE w.user_id = ?
                """,
                (uid,),
            ).fetchall()
        ]
        liked_prods = [
            dict(r)
            for r in conn.execute(
                """
                SELECT p.* FROM product_likes l
                JOIN products p ON p.id = l.product_id
                WHERE l.user_id = ?
                """,
                (uid,),
            ).fetchall()
        ]
        rec_count = conn.execute(
            "SELECT COUNT(*) FROM recommendation_logs WHERE user_id = ?", (uid,)
        ).fetchone()[0]
        capsule_count = conn.execute(
            "SELECT COUNT(*) FROM saved_capsules WHERE user_id = ?", (uid,)
        ).fetchone()[0]
        chat_count = conn.execute(
            "SELECT COUNT(*) FROM chat_conversations WHERE user_id = ?", (uid,)
        ).fetchone()[0]

    combined = {p["id"]: p for p in wish_prods + liked_prods}.values()
    cat_counts: Dict[str, int] = {}
    color_counts: Dict[str, int] = {}
    for p in combined:
        cat_counts[p["category"]] = cat_counts.get(p["category"], 0) + 1
        color_counts[p["color"]] = color_counts.get(p["color"], 0) + 1

    return {
        "summary": {
            "wishlist_count": len(wish_prods),
            "likes_count": len(liked_prods),
            "recommendations_count": rec_count,
            "capsules_count": capsule_count,
            "chat_sessions_count": chat_count,
            "wishlist_total_value": round(sum(p["price"] for p in wish_prods), 2),
        },
        "category_breakdown": [{"name": k, "count": v} for k, v in cat_counts.items()],
        "color_breakdown": [{"name": k, "count": v} for k, v in color_counts.items()],
    }
