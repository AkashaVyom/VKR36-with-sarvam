"""FastAPI application factory with lifespan, exception handling, and CORS."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_v1_router
from app.core.config import Settings, get_settings
from app.core.exceptions import Vkr36Error
from app.core.logging import configure_logging
from app.database.connection_manager import tenant_connection_manager
from app.database.master import dispose_master_engine
from app.middleware.request_context import RequestContextMiddleware

logger = logging.getLogger("vkr36.app")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings: Settings = app.state.settings
    configure_logging(settings.LOG_LEVEL)
    logger.info("Starting %s v%s (%s)", settings.APP_NAME, settings.APP_VERSION, settings.APP_ENV)
    try:
        yield
    finally:
        await tenant_connection_manager.dispose_all()
        await dispose_master_engine()
        logger.info("Shutdown complete for %s", settings.APP_NAME)


def create_app(settings_override: Settings | None = None) -> FastAPI:
    settings = settings_override or get_settings()
    docs_enabled = settings.APP_ENV != "production"

    app = FastAPI(
        title=f"{settings.APP_NAME} Backend API",
        description="VKR36 Multi-tenant Agentic AI Distribution Platform — AkashaVyom Labs",
        version=settings.APP_VERSION,
        docs_url="/docs" if docs_enabled else None,
        redoc_url="/redoc" if docs_enabled else None,
        openapi_url=f"{settings.API_V1_PREFIX}/openapi.json" if docs_enabled else None,
        lifespan=lifespan,
    )
    app.state.settings = settings

    app.add_middleware(RequestContextMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ALLOWED_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
    )

    @app.exception_handler(Vkr36Error)
    async def handle_vkr36_error(request: Request, exc: Vkr36Error) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "success": False,
                "error": {"code": exc.code, "message": exc.message},
                "request_id": getattr(request.state, "request_id", "-"),
            },
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "success": False,
                "error": {
                    "code": "VALIDATION_ERROR",
                    "message": "Request validation failed",
                    # Only plain text: the raw errors can hold values that cannot be turned into JSON.
                    "details": [{k: e[k] for k in ("type", "loc", "msg")} for e in exc.errors()],
                },
                "request_id": getattr(request.state, "request_id", "-"),
            },
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "success": False,
                "error": {"code": "INTERNAL_ERROR", "message": "An unexpected internal error occurred"},
                "request_id": getattr(request.state, "request_id", "-"),
            },
        )

    @app.get("/", tags=["Root"])
    async def root(request: Request) -> dict:
        return {
            "success": True,
            "data": {
                "service": settings.APP_NAME,
                "tagline": "Intelligence for Every Business.",
                "version": settings.APP_VERSION,
            },
            "request_id": getattr(request.state, "request_id", "-"),
        }

    app.include_router(api_v1_router, prefix=settings.API_V1_PREFIX)
    return app


app = create_app()
