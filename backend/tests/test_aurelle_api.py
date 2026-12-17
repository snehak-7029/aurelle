"""End-to-end automated tests for AURELLE Auth, Admin, Chatbot, and Real-Time WebSocket Support."""

import os
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.main import app
from database.db import get_connection
from database.seed import DEMO_ADMIN_PASSWORD, seed_database

REFUSAL_TEXT = (
    "I'm AURELLE's Style Assistant. I can only help with fashion discovery, "
    "recommendations, capsule wardrobes and support related to this application."
)


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Create an isolated SQLite DB per test session and yield a FastAPI TestClient."""
    db_file = tmp_path / "test_aurelle.db"
    monkeypatch.setenv("SQLITE_DB_PATH", str(db_file))
    monkeypatch.setenv("ADMIN_EMAIL", "admin@aurelle.com")
    monkeypatch.setenv("ADMIN_PASSWORD", DEMO_ADMIN_PASSWORD)
    monkeypatch.setenv("LLM_API_KEY", "")
    seed_database()

    with TestClient(app) as test_client:
        yield test_client


def _register_customer(client: TestClient, name="Clara Sterling", email="clara@example.com"):
    res = client.post(
        "/api/auth/register",
        json={"full_name": name, "email": email, "password": "Password123!"},
    )
    assert res.status_code == 201, res.text
    return res.json()


def _login_admin(client: TestClient):
    res = client.post(
        "/api/auth/admin/login",
        json={"email": "admin@aurelle.com", "password": DEMO_ADMIN_PASSWORD},
    )
    assert res.status_code == 200, res.text
    return res.json()


def test_1_admin_login_and_bcrypt_hash(client: TestClient):
    """Verify admin logs in with seeded credentials and DB stores bcrypt hash (never plaintext)."""
    admin_auth = _login_admin(client)
    assert admin_auth["user"]["email"] == "admin@aurelle.com"
    assert admin_auth["user"]["role"] == "admin"
    assert admin_auth["user"]["must_change_password"] is True
    assert admin_auth["access_token"]

    with get_connection() as conn:
        row = conn.execute(
            "SELECT password_hash FROM users WHERE email = 'admin@aurelle.com'"
        ).fetchone()
    assert row is not None
    assert row["password_hash"] != DEMO_ADMIN_PASSWORD
    assert row["password_hash"].startswith("$2")


def test_2_normal_user_cannot_access_admin_routes(client: TestClient):
    """Verify role-based protection blocks normal users from all admin endpoints."""
    customer = _register_customer(client)
    headers = {"Authorization": f"Bearer {customer['access_token']}"}

    assert client.get("/api/admin/dashboard", headers=headers).status_code == 403
    assert client.get("/api/admin/users", headers=headers).status_code == 403
    assert client.get("/api/admin/support/conversations", headers=headers).status_code == 403

    # Also cannot sign in through dedicated admin login endpoint
    admin_login_attempt = client.post(
        "/api/auth/admin/login",
        json={"email": "clara@example.com", "password": "Password123!"},
    )
    assert admin_login_attempt.status_code == 403


def test_3_admin_dashboard_and_management(client: TestClient):
    """Verify admin sees real DB counts, registered users, product CRUD, and attributes."""
    customer = _register_customer(client)
    admin = _login_admin(client)
    admin_headers = {"Authorization": f"Bearer {admin['access_token']}"}

    # Dashboard metrics reflect real SQLite rows
    dash = client.get("/api/admin/dashboard", headers=admin_headers)
    assert dash.status_code == 200
    metrics = dash.json()
    assert metrics["total_users"] == 1
    assert metrics["total_products"] >= 7
    assert "revenue" not in metrics

    # Admin can search & view registered users
    users_res = client.get("/api/admin/users?search=clara", headers=admin_headers)
    assert users_res.status_code == 200
    assert len(users_res.json()["users"]) == 1
    assert users_res.json()["users"][0]["email"] == "clara@example.com"

    # Admin can add a product and attribute
    prod_res = client.post(
        "/api/admin/products",
        headers=admin_headers,
        json={
            "title": "Cashmere Ribbed Turtleneck",
            "brand": "AURELLE STUDIO",
            "category": "Knitwear",
            "color": "Ivory",
            "style": "Quiet Luxury",
            "occasion": "Workwear",
            "price": 6499,
            "image_url": "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=900&q=85",
        },
    )
    assert prod_res.status_code == 201
    created_id = prod_res.json()["product"]["id"]

    # Confirm public catalog reflects new product immediately
    catalog = client.get("/api/products?search=Cashmere").json()
    assert any(p["id"] == created_id for p in catalog["items"])

    # Clean up product
    assert client.delete(f"/api/admin/products/{created_id}", headers=admin_headers).status_code == 200

    # User logout works
    user_headers = {"Authorization": f"Bearer {customer['access_token']}"}
    assert client.post("/api/auth/logout", headers=user_headers).status_code == 200


def test_4_and_5_chatbot_grounding_and_strict_domain_guardrail(client: TestClient):
    """Verify user can chat with DB-grounded assistant and unrelated topics are strictly rejected."""
    customer = _register_customer(client)
    headers = {"Authorization": f"Bearer {customer['access_token']}"}

    # In-domain fashion budget question
    res1 = client.post(
        "/api/chat/message",
        headers=headers,
        json={"message": "Suggest outfits under ₹7,500", "session_key": "sess-1"},
    )
    assert res1.status_code == 200
    body1 = res1.json()
    conv_id = body1["conversation_id"]
    assert body1["reply"]["mode"] == "fallback"
    assert len(body1["grounding_products"]) > 0
    assert all(p["price"] <= 7500 for p in body1["grounding_products"])

    # Off-topic questions must return exact required refusal message
    for unrelated in [
        "Who won the last presidential election?",
        "Write a Python quicksort algorithm for my homework",
        "What is the capital of France?",
    ]:
        off = client.post(
            "/api/chat/message",
            headers=headers,
            json={"message": unrelated, "conversation_id": conv_id, "session_key": "sess-1"},
        )
        assert off.status_code == 200
        assert off.json()["reply"]["content"] == REFUSAL_TEXT
        assert off.json()["reply"]["mode"] == "guardrail"

    # Conversation history persists in SQLite
    history = client.get(f"/api/chat/conversations/{conv_id}", headers=headers)
    assert history.status_code == 200
    assert len(history.json()["messages"]) == 8


def test_6_7_8_9_realtime_websocket_support_and_persistence(client: TestClient):
    """Verify chat escalation, real-time WebSocket message exchange, read receipts & DB persistence."""
    customer = _register_customer(client, name="Julian Mercer", email="julian@example.com")
    admin = _login_admin(client)
    user_token = customer["access_token"]
    admin_token = admin["access_token"]
    user_headers = {"Authorization": f"Bearer {user_token}"}
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 6. User starts an AI chat and escalates to Human Support
    chat_res = client.post(
        "/api/chat/message",
        headers=user_headers,
        json={"message": "I need help picking a tailored coat for workwear", "session_key": "s-2"},
    ).json()
    esc_res = client.post(
        "/api/support/escalate-from-chat",
        headers=user_headers,
        json={"chat_conversation_id": chat_res["conversation_id"]},
    )
    assert esc_res.status_code == 201
    ticket_id = esc_res.json()["conversation"]["id"]

    # 7 & 8. Both User and Admin connect over WebSocket simultaneously
    with client.websocket_connect(f"/api/ws/support?token={admin_token}") as admin_ws:
        # Admin receives initial presence event
        presence_event = admin_ws.receive_json()
        assert presence_event["type"] == "presence"
        assert presence_event["admin_online"] is True

        with client.websocket_connect(f"/api/ws/support?token={user_token}") as user_ws:
            # Drain initial presence frames
            _ = user_ws.receive_json()
            _ = admin_ws.receive_json()

            # User sends a real-time message over WebSocket
            user_ws.send_json(
                {
                    "type": "send_message",
                    "conversation_id": ticket_id,
                    "content": "Hello specialist, is the camel wool coat in stock?",
                }
            )

            # Admin receives the message instantaneously without refreshing
            admin_msg_event = admin_ws.receive_json()
            assert admin_msg_event["type"] == "new_message"
            assert admin_msg_event["conversation_id"] == ticket_id
            assert "camel wool coat" in admin_msg_event["message"]["content"]
            assert admin_msg_event["message"]["delivery_status"] == "delivered"

            # User also receives confirmation broadcast
            user_echo = user_ws.receive_json()
            assert user_echo["type"] == "new_message"

            # Admin marks read & replies over WebSocket
            admin_ws.send_json({"type": "mark_read", "conversation_id": ticket_id})
            user_read_receipt = user_ws.receive_json()
            assert user_read_receipt["type"] == "messages_read"
            assert user_read_receipt["reader_role"] == "admin"
            _ = admin_ws.receive_json()

            admin_ws.send_json(
                {
                    "type": "send_message",
                    "conversation_id": ticket_id,
                    "content": "Yes Julian, the Belted Camel Wool Wrap Coat is in stock at ₹12,999.",
                }
            )

            # User receives admin's reply instantaneously without refreshing
            user_reply_event = user_ws.receive_json()
            assert user_reply_event["type"] == "new_message"
            assert user_reply_event["message"]["sender_role"] == "admin"
            assert "12,999" in user_reply_event["message"]["content"]

    # 9. Refresh simulation: REST fetch returns full persistent SQLite transcript
    refreshed = client.get(f"/api/support/conversations/{ticket_id}", headers=user_headers)
    assert refreshed.status_code == 200
    msgs = refreshed.json()["messages"]
    assert any("camel wool coat" in m["content"] for m in msgs)
    assert any("12,999" in m["content"] and m["sender_role"] == "admin" for m in msgs)

    # Admin updates ticket status to Resolved
    patch_res = client.patch(
        f"/api/admin/support/conversations/{ticket_id}",
        headers=admin_headers,
        json={"status": "Resolved"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["conversation"]["status"] == "Resolved"


def test_10_auth_and_validation_error_handling(client: TestClient):
    """Verify proper HTTP status codes and WebSocket rejection for invalid/unauthorized requests."""
    # Invalid password
    bad_login = client.post(
        "/api/auth/admin/login",
        json={"email": "admin@aurelle.com", "password": "WrongPassword!"},
    )
    assert bad_login.status_code == 401

    # Missing/invalid JWT
    assert client.get("/api/auth/me").status_code == 401
    assert (
        client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"}).status_code
        == 401
    )

    # Empty support message validation
    customer = _register_customer(client)
    user_headers = {"Authorization": f"Bearer {customer['access_token']}"}
    empty_ticket = client.post(
        "/api/support/conversations",
        headers=user_headers,
        json={"subject": "Help", "initial_message": "   "},
    )
    assert empty_ticket.status_code == 422

    # Unauthenticated WebSocket connection is closed with 4401
    with pytest.raises(WebSocketDisconnect) as exc_info:
        with client.websocket_connect("/api/ws/support?token=bad-token"):
            pass
    assert exc_info.value.code == 4401


def test_11_ml_capsule_analytics_and_chatbot_refinement(client: TestClient):
    """Verify Scikit-learn capsule generation, outfit pairings, user/admin analytics, and chat refinement."""
    customer = _register_customer(client, name="Aria Rao", email="aria@example.com")
    admin = _login_admin(client)
    user_headers = {"Authorization": f"Bearer {customer['access_token']}"}
    admin_headers = {"Authorization": f"Bearer {admin['access_token']}"}

    # Like & wishlist a product + fetch ML recommendations
    prods = client.get("/api/products").json()["items"]
    first_id = prods[0]["id"]
    assert client.post(f"/api/products/{first_id}/like", headers=user_headers).status_code == 200
    assert client.post(f"/api/wishlist/{first_id}", headers=user_headers).status_code == 200
    rec = client.get("/api/recommendations?occasion=Workwear", headers=user_headers)
    assert rec.status_code == 200
    assert len(rec.json()["items"]) > 0
    assert "match_score" in rec.json()["items"][0]

    # Generate & persist ML Capsule Wardrobe
    cap_res = client.post(
        "/api/capsule/generate",
        headers=user_headers,
        json={"name": "Workwear Edit", "occasion": "Workwear", "budget_max": 15000, "capsule_size": 5},
    )
    assert cap_res.status_code == 201
    cap = cap_res.json()["capsule"]
    assert cap["cohesion_score"] >= 60
    assert len(cap["items"]) >= 3
    assert len(cap["outfits"]) >= 1

    saved_caps = client.get("/api/capsule/saved", headers=user_headers).json()["capsules"]
    assert len(saved_caps) == 1

    # User Analytics
    user_analytics = client.get("/api/analytics/user", headers=user_headers).json()
    assert user_analytics["summary"]["wishlist_count"] == 1
    assert user_analytics["summary"]["likes_count"] == 1
    assert user_analytics["summary"]["capsules_count"] == 1
    assert len(user_analytics["category_breakdown"]) >= 1

    # Admin enhanced analytics
    admin_dash = client.get("/api/admin/dashboard", headers=admin_headers).json()
    assert admin_dash["active_users"] >= 1
    assert len(admin_dash["most_popular_categories"]) >= 1
    assert len(admin_dash["most_liked_products"]) >= 1
    assert len(admin_dash["recent_user_activity"]) >= 1

    # Chatbot search refinement across turns
    turn1 = client.post(
        "/api/chat/message",
        headers=user_headers,
        json={"message": "Show me wool coats", "session_key": "refine-sess"},
    ).json()
    turn2 = client.post(
        "/api/chat/message",
        headers=user_headers,
        json={
            "message": "under ₹12,000",
            "conversation_id": turn1["conversation_id"],
            "session_key": "refine-sess",
        },
    ).json()
    assert len(turn2["grounding_products"]) >= 1
    assert all(p["price"] <= 12000 for p in turn2["grounding_products"])
