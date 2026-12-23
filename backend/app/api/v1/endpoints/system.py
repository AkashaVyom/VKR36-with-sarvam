"""Non-sensitive system version endpoint."""

from fastapi import APIRouter, Request

from app.core.config import get_settings

router = APIRouter(prefix="/system", tags=["System"])


@router.get("/version")
async def get_system_version(request: Request) -> dict:
    settings = get_settings()
    return {
        "success": True,
        "data": {
            "name": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "environment": settings.APP_ENV,
            "api_prefix": settings.API_V1_PREFIX,
        },
        "request_id": getattr(request.state, "request_id", "-"),
    }
