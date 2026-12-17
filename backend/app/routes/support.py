"""Real-time Customer Support REST + WebSocket endpoints."""

import json
from typing import Any, Dict
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from pydantic import BaseModel, Field, ValidationError, field_validator

from app.core.security import decode_token, fetch_user_by_id, get_current_user
from app.models.schemas import (
    EscalateChatRequest,
    SupportCreateRequest,
    SupportMessageCreate,
)
from app.services.support_ws import (
    broadcast_ticket_event,
    mark_messages_read,
    persist_and_broadcast_message,
    support_manager,
)
from database.db import get_connection

router = APIRouter()


class WsIncomingEvent(BaseModel):
    type: str
    conversation_id: int
    content: str = Field(default="", max_length=2000)
    is_typing: bool = False

    @field_validator("content")
    @classmethod
    def trim_content(cls, v: str) -> str:
        return v.strip()


@router.get("/support/status")
async def get_support_presence() -> Dict[str, Any]:
    """Return real-time online availability of support administrators."""
    return {
        "admin_online": support_manager.is_admin_online(),
        "online_admin_count": support_manager.online_admin_count(),
    }


@router.get("/support/conversations")
async def list_user_support_conversations(
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """List support conversations belonging to the authenticated user."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT sc.*,
                   a.full_name AS assigned_admin_name,
                   (SELECT content FROM support_messages sm WHERE sm.conversation_id = sc.id ORDER BY sm.id DESC LIMIT 1) AS last_message,
                   (SELECT COUNT(*) FROM support_messages sm WHERE sm.conversation_id = sc.id AND sm.sender_role = 'admin' AND sm.delivery_status != 'read') AS unread_count
            FROM support_conversations sc
            LEFT JOIN users a ON a.id = sc.assigned_admin_id
            WHERE sc.user_id = ?
            ORDER BY sc.updated_at DESC, sc.id DESC
            """,
            (current_user["id"],),
        ).fetchall()
    return {"conversations": [dict(r) for r in rows]}


@router.post("/support/conversations", status_code=status.HTTP_201_CREATED)
async def create_support_conversation(
    payload: SupportCreateRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Open a new real-time support ticket and notify online administrators."""
    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO support_conversations (user_id, subject, status, source_chat_id)
            VALUES (?, ?, 'Open', ?)
            """,
            (current_user["id"], payload.subject, payload.source_chat_id),
        )
        conv_id = cur.lastrowid
        conn.commit()

    first_msg = await persist_and_broadcast_message(
        conversation_id=conv_id,
        sender_id=current_user["id"],
        sender_role="user",
        content=payload.initial_message,
    )
    await broadcast_ticket_event("ticket_created", conv_id)

    with get_connection() as conn:
        conv = dict(
            conn.execute("SELECT * FROM support_conversations WHERE id = ?", (conv_id,)).fetchone()
        )
    return {"conversation": conv, "initial_message": first_msg}


@router.post("/support/escalate-from-chat", status_code=status.HTTP_201_CREATED)
async def escalate_chatbot_to_human_support(
    payload: EscalateChatRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Transfer an AI Style Assistant conversation into a real-time human support ticket."""
    with get_connection() as conn:
        chat = conn.execute(
            "SELECT * FROM chat_conversations WHERE id = ?", (payload.chat_conversation_id,)
        ).fetchone()
        if not chat:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat conversation not found.")
        if chat["user_id"] and chat["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

        if chat["escalated_support_id"]:
            existing = conn.execute(
                "SELECT * FROM support_conversations WHERE id = ?",
                (chat["escalated_support_id"],),
            ).fetchone()
            if existing:
                return {"conversation": dict(existing), "already_escalated": True}

        msgs = conn.execute(
            "SELECT sender, content FROM chat_messages WHERE conversation_id = ? ORDER BY id ASC",
            (payload.chat_conversation_id,),
        ).fetchall()

        summary_lines = [
            f"[{m['sender'].upper()}] {m['content']}" for m in msgs[-6:]
        ]
        summary_text = (
            "Transferred from AURELLE Style Assistant.\n\nRecent context:\n"
            + ("\n".join(summary_lines) if summary_lines else "User requested live human assistance.")
        )

        cur = conn.execute(
            """
            INSERT INTO support_conversations (user_id, subject, status, source_chat_id)
            VALUES (?, ?, 'Open', ?)
            """,
            (current_user["id"], payload.subject, payload.chat_conversation_id),
        )
        support_id = cur.lastrowid
        conn.execute(
            "UPDATE chat_conversations SET escalated_support_id = ? WHERE id = ?",
            (support_id, payload.chat_conversation_id),
        )
        conn.commit()

    await persist_and_broadcast_message(
        conversation_id=support_id,
        sender_id=current_user["id"],
        sender_role="user",
        content=summary_text,
    )
    await broadcast_ticket_event("ticket_created", support_id)

    with get_connection() as conn:
        conv = dict(
            conn.execute("SELECT * FROM support_conversations WHERE id = ?", (support_id,)).fetchone()
        )
    return {"conversation": conv, "already_escalated": False}


@router.get("/support/conversations/{conversation_id}")
async def get_support_conversation(
    conversation_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Retrieve persistent support conversation details and message history."""
    with get_connection() as conn:
        conv = conn.execute(
            """
            SELECT sc.*, u.full_name AS user_name, u.email AS user_email,
                   a.full_name AS assigned_admin_name
            FROM support_conversations sc
            JOIN users u ON u.id = sc.user_id
            LEFT JOIN users a ON a.id = sc.assigned_admin_id
            WHERE sc.id = ?
            """,
            (conversation_id,),
        ).fetchone()
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found.")
        if current_user["role"] != "admin" and conv["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

        msgs = conn.execute(
            """
            SELECT sm.*, u.full_name AS sender_name
            FROM support_messages sm
            JOIN users u ON u.id = sm.sender_id
            WHERE sm.conversation_id = ?
            ORDER BY sm.id ASC
            """,
            (conversation_id,),
        ).fetchall()

    return {"conversation": dict(conv), "messages": [dict(m) for m in msgs]}


@router.post("/support/conversations/{conversation_id}/messages")
async def post_support_message(
    conversation_id: int,
    payload: SupportMessageCreate,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Send a support message over REST (persisted in SQLite and broadcast via WebSocket)."""
    try:
        saved = await persist_and_broadcast_message(
            conversation_id=conversation_id,
            sender_id=current_user["id"],
            sender_role=current_user["role"],
            content=payload.content,
        )
        return {"message": saved}
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.post("/support/conversations/{conversation_id}/read")
async def mark_conversation_messages_read(
    conversation_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Mark unread messages from the opposite party as read."""
    try:
        updated = await mark_messages_read(conversation_id, current_user["id"], current_user["role"])
        return {"updated": updated}
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.patch("/support/conversations/{conversation_id}/close")
async def close_support_conversation(
    conversation_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Allow the ticket owner (or admin) to mark a conversation as Resolved."""
    with get_connection() as conn:
        conv = conn.execute(
            "SELECT * FROM support_conversations WHERE id = ?", (conversation_id,)
        ).fetchone()
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found.")
        if current_user["role"] != "admin" and conv["user_id"] != current_user["id"]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

        conn.execute(
            "UPDATE support_conversations SET status = 'Resolved', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (conversation_id,),
        )
        conn.commit()
        updated = dict(
            conn.execute("SELECT * FROM support_conversations WHERE id = ?", (conversation_id,)).fetchone()
        )
    await broadcast_ticket_event("ticket_updated", conversation_id)
    return {"conversation": updated}


@router.websocket("/ws/support")
async def support_websocket(
    websocket: WebSocket,
    token: str = Query(default=""),
) -> None:
    """Authenticated real-time WebSocket endpoint for customer support messaging."""
    if not token:
        await websocket.close(code=4401, reason="Missing authentication token.")
        return

    try:
        payload = decode_token(token)
        user_id = int(payload["sub"])
        user = fetch_user_by_id(user_id)
        if not user or not user["is_active"]:
            await websocket.close(code=4401, reason="Inactive or unknown user.")
            return
    except Exception:
        await websocket.close(code=4401, reason="Invalid or expired token.")
        return

    role = user["role"]
    await support_manager.connect(websocket, user_id, role)

    try:
        while True:
            raw_text = await websocket.receive_text()
            try:
                raw_json = json.loads(raw_text)
                event = WsIncomingEvent(**raw_json)
            except (json.JSONDecodeError, ValidationError) as exc:
                await websocket.send_json({"type": "error", "detail": f"Invalid payload: {exc}"})
                continue

            if event.type == "send_message":
                if not event.content:
                    await websocket.send_json({"type": "error", "detail": "Message content cannot be empty."})
                    continue
                try:
                    await persist_and_broadcast_message(
                        conversation_id=event.conversation_id,
                        sender_id=user_id,
                        sender_role=role,
                        content=event.content,
                    )
                except (ValueError, PermissionError) as exc:
                    await websocket.send_json({"type": "error", "detail": str(exc)})

            elif event.type == "mark_read":
                try:
                    await mark_messages_read(event.conversation_id, user_id, role)
                except (ValueError, PermissionError) as exc:
                    await websocket.send_json({"type": "error", "detail": str(exc)})

            elif event.type == "typing":
                with get_connection() as conn:
                    conv = conn.execute(
                        "SELECT user_id FROM support_conversations WHERE id = ?",
                        (event.conversation_id,),
                    ).fetchone()
                if not conv:
                    continue
                if role != "admin" and conv["user_id"] != user_id:
                    continue
                typing_payload = {
                    "type": "typing",
                    "conversation_id": event.conversation_id,
                    "sender_role": role,
                    "sender_name": user["full_name"],
                    "is_typing": event.is_typing,
                }
                if role == "admin":
                    await support_manager.send_to_user(conv["user_id"], typing_payload)
                else:
                    await support_manager.broadcast_to_admins(typing_payload)

            else:
                await websocket.send_json({"type": "error", "detail": f"Unsupported event type: {event.type}"})

    except WebSocketDisconnect:
        await support_manager.disconnect(websocket, user_id, role)
