"""FastAPI application entrypoint for AURELLE — AI Fashion Intelligence."""

from contextlib import asynccontextmanager
import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes.admin import router as admin_router
from app.routes.auth import router as auth_router
from app.routes.capsule import router as capsule_router
from app.routes.catalog import router as catalog_router
from app.routes.chat import router as chat_router
from app.routes.health import router as health_router
from app.routes.support import router as support_router
from database.seed import seed_database

load_dotenv()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize SQLite schema and idempotent seed data on server startup."""
    seed_database()
    yield


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    app_name = os.getenv("APP_NAME", "AURELLE — AI Fashion Intelligence")
    cors_origins_raw = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    )
    cors_origins = [origin.strip() for origin in cors_origins_raw.split(",") if origin.strip()]

    application = FastAPI(
        title=app_name,
        description=(
            "Backend API for AURELLE — Personalized Fashion Recommendation System, "
            "Domain-Restricted AI Chatbot, Admin Panel, and Real-Time WebSocket Customer Support."
        ),
        version="2.0.0",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(health_router, prefix="/api", tags=["System"])
    application.include_router(auth_router, prefix="/api/auth", tags=["Authentication"])
    application.include_router(catalog_router, prefix="/api", tags=["Catalog & User"])
    application.include_router(capsule_router, prefix="/api", tags=["ML Capsule & Analytics"])
    application.include_router(chat_router, prefix="/api/chat", tags=["AI Style Assistant"])
    application.include_router(support_router, prefix="/api", tags=["Real-Time Support"])
    application.include_router(admin_router, prefix="/api/admin", tags=["Admin Panel"])
    return application


app = create_app()
