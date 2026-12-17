"""AI Style Assistant chatbot endpoints with conversation persistence."""

import json
from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.security import get_optional_user
from app.models.schemas import ChatMessageRequest
from app.services.chatbot_service import process_chat_message
from database.db import get_connection

router = APIRouter()


@router.post("/message")
async def send_chat_message(
    payload: ChatMessageRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_user),
) -> Dict[str, Any]:
    """Send a message to AURELLE's domain-restricted Style Assistant."""
    uid = current_user["id"] if current_user else None
    try:
        return await process_chat_message(
            user_id=uid,
            session_key=payload.session_key,
            conversation_id=payload.conversation_id,
            user_message=payload.message,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


@router.get("/conversations")
async def list_chat_conversations(
    session_key: str = Query(default="default-guest"),
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_user),
) -> Dict[str, Any]:
    """List persistent chatbot conversations for the current user or guest session."""
    with get_connection() as conn:
        if current_user:
            rows = conn.execute(
                """
                SELECT * FROM chat_conversations
                WHERE user_id = ?
                ORDER BY updated_at DESC, id DESC
                """,
                (current_user["id"],),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT * FROM chat_conversations
                WHERE user_id IS NULL AND session_key = ?
                ORDER BY updated_at DESC, id DESC
                """,
                (session_key,),
            ).fetchall()
    return {"conversations": [dict(r) for r in rows]}


@router.get("/conversations/{conversation_id}")
async def get_chat_conversation(
    conversation_id: int,
    session_key: str = Query(default="default-guest"),
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_user),
) -> Dict[str, Any]:
    """Return full persisted message history for a chatbot conversation."""
    with get_connection() as conn:
        conv = conn.execute(
            "SELECT * FROM chat_conversations WHERE id = ?", (conversation_id,)
        ).fetchone()
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
        if current_user:
            if conv["user_id"] and conv["user_id"] != current_user["id"] and current_user["role"] != "admin":
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
        elif conv["user_id"] is not None or conv["session_key"] != session_key:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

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


@router.delete("/conversations/{conversation_id}")
async def clear_chat_conversation(
    conversation_id: int,
    session_key: str = Query(default="default-guest"),
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_user),
) -> Dict[str, str]:
    """Delete a chatbot conversation and all its messages."""
    with get_connection() as conn:
        conv = conn.execute(
            "SELECT * FROM chat_conversations WHERE id = ?", (conversation_id,)
        ).fetchone()
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
        if current_user:
            if conv["user_id"] and conv["user_id"] != current_user["id"] and current_user["role"] != "admin":
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
        elif conv["user_id"] is not None or conv["session_key"] != session_key:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

        conn.execute("DELETE FROM chat_conversations WHERE id = ?", (conversation_id,))
        conn.commit()
    return {"status": "cleared"}


@router.delete("/history")
async def clear_all_chat_history(
    session_key: str = Query(default="default-guest"),
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_user),
) -> Dict[str, str]:
    """Clear all chatbot conversations for the current user or guest session."""
    with get_connection() as conn:
        if current_user:
            conn.execute("DELETE FROM chat_conversations WHERE user_id = ?", (current_user["id"],))
        else:
            conn.execute(
                "DELETE FROM chat_conversations WHERE user_id IS NULL AND session_key = ?",
                (session_key,),
            )
        conn.commit()
    return {"status": "all_cleared"}
