"""System health and foundation metadata services for AURELLE."""

from datetime import datetime, timezone
import os

from app.models.schemas import HealthResponse, ModuleStatus, SystemOverviewResponse
from database.db import check_database_connection


def get_health_status() -> HealthResponse:
    """Gather live service and SQLite database connectivity metrics."""
    db_ok = check_database_connection()
    return HealthResponse(
        status="ok" if db_ok else "degraded",
        service=os.getenv("APP_NAME", "AURELLE — AI Fashion Intelligence"),
        version="2.0.0",
        stage="Stage 2 — Admin Panel, AI Chatbot & Real-Time Support",
        database_connected=db_ok,
        database_engine="SQLite",
        timestamp_utc=datetime.now(timezone.utc).isoformat(),
    )


def get_system_overview() -> SystemOverviewResponse:
    """Return active backend modules."""
    modules = [
        ModuleStatus(
            name="Role-Based Auth & Security",
            route_prefix="/api/auth",
            status="active",
            description="JWT authentication, bcrypt hashing, and User/Admin role guards.",
        ),
        ModuleStatus(
            name="Fashion Catalog & Recommendations",
            route_prefix="/api/products",
            status="active",
            description="Live SQLite product catalog, preferences, wishlist, likes, and recommendations.",
        ),
        ModuleStatus(
            name="AURELLE Style Assistant",
            route_prefix="/api/chat",
            status="active",
            description="Domain-restricted LLM & grounded fallback chatbot with DB persistence.",
        ),
        ModuleStatus(
            name="Real-Time Customer Support",
            route_prefix="/api/ws/support",
            status="active",
            description="WebSocket live messaging, presence, typing indicators, and ticket lifecycle.",
        ),
        ModuleStatus(
            name="Admin Intelligence Panel",
            route_prefix="/api/admin",
            status="active",
            description="Real-time dashboard metrics, catalog CRUD, user management, and support desk.",
        ),
    ]
    return SystemOverviewResponse(
        platform="AURELLE",
        stage="admin-and-realtime-support",
        modules=modules,
    )
