"""Real-time WebSocket connection manager and persistence helpers for Customer Support."""

from datetime import datetime, timezone
from typing import Any, Dict, Optional, Set
from fastapi import WebSocket

from database.db import get_connection


class SupportConnectionManager:
    """Manage live WebSocket connections for users and support administrators."""

    def __init__(self) -> None:
        self.user_sockets: Dict[int, Set[WebSocket]] = {}
        self.admin_sockets: Dict[int, Set[WebSocket]] = {}

    def is_admin_online(self) -> bool:
        return any(len(conns) > 0 for conns in self.admin_sockets.values())

    def online_admin_count(self) -> int:
        return sum(1 for conns in self.admin_sockets.values() if len(conns) > 0)

    def is_user_online(self, user_id: int) -> bool:
        return len(self.user_sockets.get(user_id, set())) > 0

    async def connect(self, websocket: WebSocket, user_id: int, role: str) -> None:
        await websocket.accept()
        if role == "admin":
            self.admin_sockets.setdefault(user_id, set()).add(websocket)
        else:
            self.user_sockets.setdefault(user_id, set()).add(websocket)
        await self.broadcast_presence()

    async def disconnect(self, websocket: WebSocket, user_id: int, role: str) -> None:
        bucket = self.admin_sockets if role == "admin" else self.user_sockets
        if user_id in bucket:
            bucket[user_id].discard(websocket)
            if not bucket[user_id]:
                del bucket[user_id]
        await self.broadcast_presence()

    async def _send_set(self, sockets: Set[WebSocket], payload: Dict[str, Any]) -> None:
        dead: Set[WebSocket] = set()
        for ws in list(sockets):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.add(ws)
        for ws in dead:
            sockets.discard(ws)

    async def send_to_user(self, user_id: int, payload: Dict[str, Any]) -> None:
        sockets = self.user_sockets.get(user_id)
        if sockets:
            await self._send_set(sockets, payload)

    async def broadcast_to_admins(self, payload: Dict[str, Any]) -> None:
        for sockets in list(self.admin_sockets.values()):
            await self._send_set(sockets, payload)

    async def broadcast_presence(self) -> None:
        payload = {
            "type": "presence",
            "admin_online": self.is_admin_online(),
            "online_admin_count": self.online_admin_count(),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        for sockets in list(self.user_sockets.values()):
            await self._send_set(sockets, payload)
        await self.broadcast_to_admins(payload)


support_manager = SupportConnectionManager()


def _fetch_conversation_row(conversation_id: int) -> Optional[Dict[str, Any]]:
    with get_connection() as conn:
        row = conn.execute(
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
    return dict(row) if row else None


async def persist_and_broadcast_message(
    conversation_id: int,
    sender_id: int,
    sender_role: str,
    content: str,
) -> Dict[str, Any]:
    """Validate authorization, persist a support message, and broadcast over WebSockets."""
    conv = _fetch_conversation_row(conversation_id)
    if not conv:
        raise ValueError("Support conversation not found.")

    if sender_role != "admin" and conv["user_id"] != sender_id:
        raise PermissionError("You are not authorized to message in this conversation.")

    recipient_online = (
        support_manager.is_admin_online()
        if sender_role == "user"
        else support_manager.is_user_online(conv["user_id"])
    )
    delivery_status = "delivered" if recipient_online else "sent"

    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO support_messages (conversation_id, sender_id, sender_role, content, delivery_status)
            VALUES (?, ?, ?, ?, ?)
            """,
            (conversation_id, sender_id, sender_role, content, delivery_status),
        )
        msg_id = cur.lastrowid

        # Automatically move Open ticket to In Progress when an admin replies
        if sender_role == "admin" and conv["status"] == "Open":
            conn.execute(
                """
                UPDATE support_conversations
                SET status = 'In Progress',
                    assigned_admin_id = COALESCE(assigned_admin_id, ?),
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (sender_id, conversation_id),
            )
        else:
            conn.execute(
                "UPDATE support_conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                (conversation_id,),
            )

        conn.commit()
        saved = dict(
            conn.execute(
                """
                SELECT sm.*, u.full_name AS sender_name
                FROM support_messages sm
                JOIN users u ON u.id = sm.sender_id
                WHERE sm.id = ?
                """,
                (msg_id,),
            ).fetchone()
        )

    updated_conv = _fetch_conversation_row(conversation_id)
    event = {
        "type": "new_message",
        "conversation_id": conversation_id,
        "message": saved,
        "conversation": updated_conv,
    }
    await support_manager.send_to_user(conv["user_id"], event)
    await support_manager.broadcast_to_admins(event)
    return saved


async def mark_messages_read(conversation_id: int, reader_id: int, reader_role: str) -> int:
    """Mark messages from the opposite role as read and notify participants."""
    conv = _fetch_conversation_row(conversation_id)
    if not conv:
        raise ValueError("Support conversation not found.")
    if reader_role != "admin" and conv["user_id"] != reader_id:
        raise PermissionError("Unauthorized.")

    opposite_role = "admin" if reader_role == "user" else "user"
    now_iso = datetime.now(timezone.utc).isoformat()

    with get_connection() as conn:
        cur = conn.execute(
            """
            UPDATE support_messages
            SET delivery_status = 'read', read_at = ?
            WHERE conversation_id = ?
              AND sender_role = ?
              AND delivery_status != 'read'
            """,
            (now_iso, conversation_id, opposite_role),
        )
        updated_count = cur.rowcount
        conn.commit()

    if updated_count > 0:
        receipt_event = {
            "type": "messages_read",
            "conversation_id": conversation_id,
            "reader_role": reader_role,
            "read_at": now_iso,
        }
        await support_manager.send_to_user(conv["user_id"], receipt_event)
        await support_manager.broadcast_to_admins(receipt_event)

    return updated_count


async def broadcast_ticket_event(event_type: str, conversation_id: int) -> None:
    """Notify user and all admins about ticket creation, assignment, or status updates."""
    conv = _fetch_conversation_row(conversation_id)
    if not conv:
        return
    payload = {
        "type": event_type,
        "conversation_id": conversation_id,
        "conversation": conv,
    }
    await support_manager.send_to_user(conv["user_id"], payload)
    await support_manager.broadcast_to_admins(payload)
