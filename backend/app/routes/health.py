"""Health and system status endpoints for frontend-backend verification."""

from fastapi import APIRouter

from app.models.schemas import HealthResponse, SystemOverviewResponse
from app.services.system_service import get_health_status, get_system_overview

router = APIRouter()


@router.get("/health", response_model=HealthResponse, summary="Check backend and SQLite health")
async def health_check() -> HealthResponse:
    """Return live backend API and SQLite database connectivity status."""
    return get_health_status()


@router.get("/system/overview", response_model=SystemOverviewResponse, summary="List platform modules")
async def system_overview() -> SystemOverviewResponse:
    """Return architecture stage and planned module registry."""
    return get_system_overview()
