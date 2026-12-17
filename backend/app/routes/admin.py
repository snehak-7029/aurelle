"""Protected Administrator routes for dashboard analytics, catalog CRUD, users, chatbot & support."""

import json
from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.security import require_admin
from app.models.schemas import (
    AdminDashboardMetrics,
    AttributeCreate,
    ProductCreate,
    ProductUpdate,
    SupportMessageCreate,
    SupportTicketAdminUpdate,
    UserStatusUpdate,
)
from app.services.support_ws import (
    broadcast_ticket_event,
    persist_and_broadcast_message,
    support_manager,
)
from database.db import get_connection

router = APIRouter(dependencies=[Depends(require_admin)])


@router.get("/dashboard", response_model=AdminDashboardMetrics)
async def get_admin_dashboard() -> AdminDashboardMetrics:
    """Return real-time database metrics, category popularity, liked items, and recent activity."""
    with get_connection() as conn:
        total_users = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'user'").fetchone()[0]
        active_users = conn.execute(
            "SELECT COUNT(*) FROM users WHERE role = 'user' AND is_active = 1"
        ).fetchone()[0]
        total_products = conn.execute("SELECT COUNT(*) FROM products").fetchone()[0]
        total_recommendations = conn.execute("SELECT COUNT(*) FROM recommendation_logs").fetchone()[0]
        total_chatbot_conversations = conn.execute("SELECT COUNT(*) FROM chat_conversations").fetchone()[0]
        total_chatbot_interactions = conn.execute("SELECT COUNT(*) FROM chat_messages").fetchone()[0]
        active_support_conversations = conn.execute(
            "SELECT COUNT(*) FROM support_conversations WHERE status != 'Resolved'"
        ).fetchone()[0]
        total_likes = conn.execute("SELECT COUNT(*) FROM product_likes").fetchone()[0]
        total_wishlist_items = conn.execute("SELECT COUNT(*) FROM wishlist_items").fetchone()[0]

        attr_rows = conn.execute(
            "SELECT attr_type, COUNT(*) AS cnt FROM fashion_attributes GROUP BY attr_type"
        ).fetchall()
        attribute_counts = {row["attr_type"]: row["cnt"] for row in attr_rows}

        cat_rows = conn.execute(
            """
            SELECT p.category AS category,
                   COUNT(DISTINCT p.id) AS product_count,
                   COUNT(DISTINCT l.id) AS likes_count,
                   COUNT(DISTINCT w.id) AS wishlist_count
            FROM products p
            LEFT JOIN product_likes l ON l.product_id = p.id
            LEFT JOIN wishlist_items w ON w.product_id = p.id
            GROUP BY p.category
            ORDER BY (COUNT(DISTINCT l.id) + COUNT(DISTINCT w.id) + COUNT(DISTINCT p.id)) DESC
            """
        ).fetchall()
        most_popular_categories = [dict(r) for r in cat_rows]

        liked_rows = conn.execute(
            """
            SELECT p.id, p.title, p.category, p.price,
                   COUNT(l.id) AS likes_count
            FROM products p
            LEFT JOIN product_likes l ON l.product_id = p.id
            GROUP BY p.id
            ORDER BY likes_count DESC, p.id ASC
            LIMIT 5
            """
        ).fetchall()
        most_liked_products = [dict(r) for r in liked_rows]

        activity_rows = conn.execute(
            """
            SELECT 'Registration' AS event_type, full_name AS actor, email AS detail, created_at
            FROM users WHERE role = 'user'
            UNION ALL
            SELECT 'Recommendation' AS event_type, COALESCE(u.full_name, 'Guest') AS actor, rl.query_context AS detail, rl.created_at
            FROM recommendation_logs rl LEFT JOIN users u ON u.id = rl.user_id
            UNION ALL
            SELECT 'Support Ticket' AS event_type, u.full_name AS actor, sc.subject AS detail, sc.created_at
            FROM support_conversations sc JOIN users u ON u.id = sc.user_id
            ORDER BY created_at DESC
            LIMIT 10
            """
        ).fetchall()
        recent_user_activity = [dict(r) for r in activity_rows]

    return AdminDashboardMetrics(
        total_users=total_users,
        active_users=active_users,
        total_products=total_products,
        total_recommendations=total_recommendations,
        total_chatbot_conversations=total_chatbot_conversations,
        total_chatbot_interactions=total_chatbot_interactions,
        active_support_conversations=active_support_conversations,
        total_likes=total_likes,
        total_wishlist_items=total_wishlist_items,
        online_admins=support_manager.online_admin_count(),
        attribute_counts=attribute_counts,
        most_popular_categories=most_popular_categories,
        most_liked_products=most_liked_products,
        recent_user_activity=recent_user_activity,
    )


@router.get("/users")
async def list_registered_users(
    search: Optional[str] = Query(default=None),
    role: Optional[str] = Query(default=None),
) -> Dict[str, Any]:
    """List and search registered users without exposing password hashes."""
    clauses = ["1=1"]
    params = []
    if search and search.strip():
        like = f"%{search.strip()}%"
        clauses.append("(u.full_name LIKE ? OR u.email LIKE ?)")
        params.extend([like, like])
    if role in ("user", "admin"):
        clauses.append("u.role = ?")
        params.append(role)

    sql = f"""
        SELECT u.id, u.full_name, u.email, u.role, u.is_active, u.created_at, u.last_login_at,
               (SELECT COUNT(*) FROM wishlist_items w WHERE w.user_id = u.id) AS wishlist_count,
               (SELECT COUNT(*) FROM product_likes l WHERE l.user_id = u.id) AS likes_count,
               (SELECT COUNT(*) FROM support_conversations s WHERE s.user_id = u.id) AS support_count
        FROM users u
        WHERE {' AND '.join(clauses)}
        ORDER BY u.created_at DESC, u.id DESC
    """
    with get_connection() as conn:
        rows = conn.execute(sql, params).fetchall()
    users = []
    for r in rows:
        item = dict(r)
        item["is_active"] = bool(item["is_active"])
        users.append(item)
    return {"users": users, "total": len(users)}


@router.patch("/users/{user_id}/status")
async def update_user_status(
    user_id: int,
    payload: UserStatusUpdate,
    admin_user: Dict[str, Any] = Depends(require_admin),
) -> Dict[str, Any]:
    """Activate or deactivate a user account."""
    if user_id == admin_user["id"] and not payload.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot deactivate their own active session.",
        )
    with get_connection() as conn:
        target = conn.execute("SELECT id, role FROM users WHERE id = ?", (user_id,)).fetchone()
        if not target:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
        conn.execute(
            "UPDATE users SET is_active = ? WHERE id = ?",
            (1 if payload.is_active else 0, user_id),
        )
        conn.commit()
    return {"user_id": user_id, "is_active": payload.is_active}


@router.get("/users/{user_id}/preferences")
async def get_user_preferences_admin(user_id: int) -> Dict[str, Any]:
    """Inspect a registered user's saved style preferences."""
    with get_connection() as conn:
        user = conn.execute(
            "SELECT id, full_name, email, role FROM users WHERE id = ?", (user_id,)
        ).fetchone()
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
        pref = conn.execute(
            "SELECT * FROM user_preferences WHERE user_id = ?", (user_id,)
        ).fetchone()
    if not pref:
        return {"user": dict(user), "preferences": None}
    return {
        "user": dict(user),
        "preferences": {
            "preferred_styles": json.loads(pref["preferred_styles"]),
            "preferred_colors": json.loads(pref["preferred_colors"]),
            "preferred_occasions": json.loads(pref["preferred_occasions"]),
            "budget_min": pref["budget_min"],
            "budget_max": pref["budget_max"],
            "climate": pref["climate"],
            "updated_at": pref["updated_at"],
        },
    }


@router.get("/preferences")
async def list_all_user_preferences() -> Dict[str, Any]:
    """Return all user preference profiles for admin style insights."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT u.id AS user_id, u.full_name, u.email,
                   up.preferred_styles, up.preferred_colors, up.preferred_occasions,
                   up.budget_min, up.budget_max, up.climate, up.updated_at
            FROM user_preferences up
            JOIN users u ON u.id = up.user_id
            ORDER BY up.updated_at DESC
            """
        ).fetchall()
    items = []
    for r in rows:
        items.append(
            {
                "user_id": r["user_id"],
                "full_name": r["full_name"],
                "email": r["email"],
                "preferred_styles": json.loads(r["preferred_styles"]),
                "preferred_colors": json.loads(r["preferred_colors"]),
                "preferred_occasions": json.loads(r["preferred_occasions"]),
                "budget_min": r["budget_min"],
                "budget_max": r["budget_max"],
                "climate": r["climate"],
                "updated_at": r["updated_at"],
            }
        )
    return {"items": items}


# --- Product Management ---

@router.post("/products", status_code=status.HTTP_201_CREATED)
async def create_product(payload: ProductCreate) -> Dict[str, Any]:
    """Add a new fashion product to the catalog."""
    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO products (
                title, brand, category, color, style, occasion,
                season, fabric, price, image_url, tag, description, in_stock
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.title.strip(),
                payload.brand.strip(),
                payload.category.strip(),
                payload.color.strip(),
                payload.style.strip(),
                payload.occasion.strip(),
                payload.season.strip(),
                payload.fabric.strip(),
                payload.price,
                payload.image_url.strip(),
                payload.tag.strip(),
                payload.description.strip(),
                1 if payload.in_stock else 0,
            ),
        )
        prod_id = cur.lastrowid
        conn.commit()
        created = dict(conn.execute("SELECT * FROM products WHERE id = ?", (prod_id,)).fetchone())
    created["in_stock"] = bool(created["in_stock"])
    return {"product": created}


@router.put("/products/{product_id}")
async def update_product(product_id: int, payload: ProductUpdate) -> Dict[str, Any]:
    """Edit an existing fashion product."""
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No fields supplied.")

    with get_connection() as conn:
        existing = conn.execute("SELECT id FROM products WHERE id = ?", (product_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")

        assignments = []
        values = []
        for field, value in updates.items():
            assignments.append(f"{field} = ?")
            if field == "in_stock":
                values.append(1 if value else 0)
            elif isinstance(value, str):
                values.append(value.strip())
            else:
                values.append(value)

        assignments.append("updated_at = CURRENT_TIMESTAMP")
        values.append(product_id)

        conn.execute(f"UPDATE products SET {', '.join(assignments)} WHERE id = ?", values)
        conn.commit()
        updated = dict(conn.execute("SELECT * FROM products WHERE id = ?", (product_id,)).fetchone())
    updated["in_stock"] = bool(updated["in_stock"])
    return {"product": updated}


@router.delete("/products/{product_id}")
async def delete_product(product_id: int) -> Dict[str, str]:
    """Delete a fashion product from the catalog."""
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM products WHERE id = ?", (product_id,))
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    return {"status": "deleted"}


# --- Attributes (Categories, Colors, Styles, Occasions) ---

@router.get("/attributes")
async def list_attributes_admin() -> Dict[str, Any]:
    """List all fashion attributes with IDs for management."""
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM fashion_attributes ORDER BY attr_type, value"
        ).fetchall()
    return {"attributes": [dict(r) for r in rows]}


@router.post("/attributes", status_code=status.HTTP_201_CREATED)
async def add_attribute(payload: AttributeCreate) -> Dict[str, Any]:
    """Add a category, color, style, or occasion attribute."""
    with get_connection() as conn:
        existing = conn.execute(
            "SELECT id FROM fashion_attributes WHERE attr_type = ? AND LOWER(value) = LOWER(?)",
            (payload.attr_type, payload.value),
        ).fetchone()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"{payload.attr_type.title()} '{payload.value}' already exists.",
            )
        cur = conn.execute(
            "INSERT INTO fashion_attributes (attr_type, value) VALUES (?, ?)",
            (payload.attr_type, payload.value),
        )
        attr_id = cur.lastrowid
        conn.commit()
        row = dict(conn.execute("SELECT * FROM fashion_attributes WHERE id = ?", (attr_id,)).fetchone())
    return {"attribute": row}


@router.delete("/attributes/{attr_id}")
async def delete_attribute(attr_id: int) -> Dict[str, str]:
    """Remove a fashion attribute."""
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM fashion_attributes WHERE id = ?", (attr_id,))
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attribute not found.")
    return {"status": "deleted"}


# --- Product Popularity & Recommendation Activity ---

@router.get("/analytics/popularity")
async def get_product_popularity() -> Dict[str, Any]:
    """Return real product popularity ranked by likes and wishlist saves."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT p.id, p.title, p.brand, p.category, p.price, p.image_url,
                   (SELECT COUNT(*) FROM product_likes l WHERE l.product_id = p.id) AS likes_count,
                   (SELECT COUNT(*) FROM wishlist_items w WHERE w.product_id = p.id) AS wishlist_count
            FROM products p
            ORDER BY (likes_count + wishlist_count) DESC, p.id ASC
            """
        ).fetchall()
    return {"items": [dict(r) for r in rows]}


@router.get("/recommendations/logs")
async def get_recommendation_logs() -> Dict[str, Any]:
    """Return recent recommendation activity logs from SQLite."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT rl.*, u.full_name AS user_name, u.email AS user_email
            FROM recommendation_logs rl
            LEFT JOIN users u ON u.id = rl.user_id
            ORDER BY rl.id DESC
            LIMIT 50
            """
        ).fetchall()
    logs = []
    for r in rows:
        item = dict(r)
        item["recommended_product_ids"] = json.loads(item["recommended_product_ids"])
        logs.append(item)
    return {"logs": logs}


# --- Chatbot Monitoring & Escalation ---

@router.get("/chat/conversations")
async def list_all_chat_conversations() -> Dict[str, Any]:
    """View all AI Style Assistant conversations across users and guests."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT cc.*, u.full_name AS user_name, u.email AS user_email,
                   (SELECT COUNT(*) FROM chat_messages cm WHERE cm.conversation_id = cc.id) AS message_count,
                   (SELECT content FROM chat_messages cm WHERE cm.conversation_id = cc.id ORDER BY cm.id DESC LIMIT 1) AS last_message
            FROM chat_conversations cc
            LEFT JOIN users u ON u.id = cc.user_id
            ORDER BY cc.updated_at DESC, cc.id DESC
            """
        ).fetchall()
    return {"conversations": [dict(r) for r in rows]}


@router.get("/chat/conversations/{conversation_id}")
async def get_chat_conversation_admin(conversation_id: int) -> Dict[str, Any]:
    """Inspect messages inside any chatbot conversation."""
    with get_connection() as conn:
        conv = conn.execute(
            """
            SELECT cc.*, u.full_name AS user_name, u.email AS user_email
            FROM chat_conversations cc
            LEFT JOIN users u ON u.id = cc.user_id
            WHERE cc.id = ?
            """,
            (conversation_id,),
        ).fetchone()
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
        msgs = conn.execute(
            "SELECT * FROM chat_messages WHERE conversation_id = ? ORDER BY id ASC",
            (conversation_id,),
        ).fetchall()
    formatted = []
    for m in msgs:
        d = dict(m)
        d["grounding_product_ids"] = json.loads(d["grounding_product_ids"])
        formatted.append(d)
    return {"conversation": dict(conv), "messages": formatted}


@router.post("/chat/conversations/{conversation_id}/transfer")
async def transfer_chat_to_support(
    conversation_id: int,
    admin_user: Dict[str, Any] = Depends(require_admin),
) -> Dict[str, Any]:
    """Transfer a registered user's chatbot conversation into human support."""
    with get_connection() as conn:
        chat = conn.execute(
            "SELECT * FROM chat_conversations WHERE id = ?", (conversation_id,)
        ).fetchone()
        if not chat:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat conversation not found.")
        if not chat["user_id"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot transfer anonymous guest chat without a registered user account.",
            )
        if chat["escalated_support_id"]:
            existing = conn.execute(
                "SELECT * FROM support_conversations WHERE id = ?", (chat["escalated_support_id"],)
            ).fetchone()
            if existing:
                return {"support_conversation": dict(existing), "already_transferred": True}

        msgs = conn.execute(
            "SELECT sender, content FROM chat_messages WHERE conversation_id = ? ORDER BY id ASC",
            (conversation_id,),
        ).fetchall()
        transcript = "\n".join(f"[{m['sender'].upper()}] {m['content']}" for m in msgs[-6:])
        cur = conn.execute(
            """
            INSERT INTO support_conversations (user_id, assigned_admin_id, subject, status, source_chat_id)
            VALUES (?, ?, ?, 'In Progress', ?)
            """,
            (chat["user_id"], admin_user["id"], f"Escalated: {chat['title']}", conversation_id),
        )
        support_id = cur.lastrowid
        conn.execute(
            "UPDATE chat_conversations SET escalated_support_id = ? WHERE id = ?",
            (support_id, conversation_id),
        )
        conn.commit()

    await persist_and_broadcast_message(
        conversation_id=support_id,
        sender_id=admin_user["id"],
        sender_role="admin",
        content=f"Human specialist joined from your Style Assistant session.\n\nTranscript:\n{transcript}",
    )
    await broadcast_ticket_event("ticket_created", support_id)

    with get_connection() as conn:
        ticket = dict(
            conn.execute("SELECT * FROM support_conversations WHERE id = ?", (support_id,)).fetchone()
        )
    return {"support_conversation": ticket, "already_transferred": False}


# --- Admin Support Ticket Desk ---

@router.get("/support/conversations")
async def list_all_support_tickets(
    ticket_status: Optional[str] = Query(default=None, alias="status"),
) -> Dict[str, Any]:
    """List all customer support tickets with user details and unread counts."""
    clauses = ["1=1"]
    params = []
    if ticket_status in ("Open", "In Progress", "Resolved"):
        clauses.append("sc.status = ?")
        params.append(ticket_status)

    sql = f"""
        SELECT sc.*,
               u.full_name AS user_name,
               u.email AS user_email,
               a.full_name AS assigned_admin_name,
               (SELECT content FROM support_messages sm WHERE sm.conversation_id = sc.id ORDER BY sm.id DESC LIMIT 1) AS last_message,
               (SELECT COUNT(*) FROM support_messages sm WHERE sm.conversation_id = sc.id AND sm.sender_role = 'user' AND sm.delivery_status != 'read') AS unread_count
        FROM support_conversations sc
        JOIN users u ON u.id = sc.user_id
        LEFT JOIN users a ON a.id = sc.assigned_admin_id
        WHERE {' AND '.join(clauses)}
        ORDER BY CASE sc.status WHEN 'Open' THEN 1 WHEN 'In Progress' THEN 2 ELSE 3 END,
                 sc.updated_at DESC, sc.id DESC
    """
    with get_connection() as conn:
        rows = conn.execute(sql, params).fetchall()
    return {"conversations": [dict(r) for r in rows]}


@router.patch("/support/conversations/{conversation_id}")
async def update_support_ticket(
    conversation_id: int,
    payload: SupportTicketAdminUpdate,
    admin_user: Dict[str, Any] = Depends(require_admin),
) -> Dict[str, Any]:
    """Assign a support conversation to an admin or change ticket status."""
    with get_connection() as conn:
        conv = conn.execute(
            "SELECT * FROM support_conversations WHERE id = ?", (conversation_id,)
        ).fetchone()
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found.")

        updates = []
        values = []
        if payload.status is not None:
            updates.append("status = ?")
            values.append(payload.status)
        if payload.assigned_admin_id is not None:
            target_admin = conn.execute(
                "SELECT id FROM users WHERE id = ? AND role = 'admin'",
                (payload.assigned_admin_id,),
            ).fetchone()
            if not target_admin:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Assigned user must be an active administrator.",
                )
            updates.append("assigned_admin_id = ?")
            values.append(payload.assigned_admin_id)
        elif payload.status == "In Progress" and conv["assigned_admin_id"] is None:
            updates.append("assigned_admin_id = ?")
            values.append(admin_user["id"])

        if not updates:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No updates provided.")

        updates.append("updated_at = CURRENT_TIMESTAMP")
        values.append(conversation_id)
        conn.execute(
            f"UPDATE support_conversations SET {', '.join(updates)} WHERE id = ?",
            values,
        )
        conn.commit()
        updated = dict(
            conn.execute("SELECT * FROM support_conversations WHERE id = ?", (conversation_id,)).fetchone()
        )

    await broadcast_ticket_event("ticket_updated", conversation_id)
    return {"conversation": updated}


@router.post("/support/conversations/{conversation_id}/reply")
async def admin_reply_support(
    conversation_id: int,
    payload: SupportMessageCreate,
    admin_user: Dict[str, Any] = Depends(require_admin),
) -> Dict[str, Any]:
    """Admin reply over REST that persists and pushes over WebSocket."""
    try:
        saved = await persist_and_broadcast_message(
            conversation_id=conversation_id,
            sender_id=admin_user["id"],
            sender_role="admin",
            content=payload.content,
        )
        return {"message": saved}
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
