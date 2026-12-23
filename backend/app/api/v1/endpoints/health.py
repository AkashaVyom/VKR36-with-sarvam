"""Liveness, readiness, and health endpoints."""

from fastapi import APIRouter, Request, status
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.database.master import check_master_db_connectivity

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("/live")
async def liveness(request: Request) -> dict:
    """Liveness probe — never depends on database availability."""
    return {
        "success": True,
        "data": {"status": "alive"},
        "request_id": getattr(request.state, "request_id", "-"),
    }


@router.get("/ready")
async def readiness(request: Request) -> JSONResponse:
    """Readiness probe — verifies actual PostgreSQL master DB connectivity."""
    req_id = getattr(request.state, "request_id", "-")
    ok, db_status = await check_master_db_connectivity()
    if not ok:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "success": False,
                "error": {
                    "code": "SERVICE_UNAVAILABLE",
                    "message": "Master database is unavailable",
                },
                "request_id": req_id,
            },
        )
    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={
            "success": True,
            "data": {"status": "ready", "master_database": db_status},
            "request_id": req_id,
        },
    )


@router.get("")
async def health_summary(request: Request) -> JSONResponse:
    """Combined health status (returns 503 if required master DB is down)."""
    settings = get_settings()
    req_id = getattr(request.state, "request_id", "-")
    ok, db_status = await check_master_db_connectivity()
    payload = {
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.APP_ENV,
        "master_database": db_status,
    }
    if not ok:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "success": False,
                "error": {
                    "code": "SERVICE_UNAVAILABLE",
                    "message": "Required database infrastructure is unavailable",
                    "details": payload,
                },
                "request_id": req_id,
            },
        )
    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={"success": True, "data": payload, "request_id": req_id},
    )
