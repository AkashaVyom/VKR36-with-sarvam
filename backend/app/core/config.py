"""Validated application configuration using Pydantic Settings."""

from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    APP_NAME: str = "VKR36"
    APP_ENV: Literal["development", "staging", "production", "test"] = "development"
    APP_VERSION: str = "0.3.0"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"

    BACKEND_HOST: str = "127.0.0.1"
    BACKEND_PORT: int = 8000
    FRONTEND_URL: str = "http://localhost:3000"

    MASTER_DATABASE_URL: str = Field(
        default="postgresql+asyncpg://vkr36_dev:change_me_local_only@127.0.0.1:5432/vkr36_master"
    )
    TENANT_DATABASE_HOST: str = "127.0.0.1"
    TENANT_DATABASE_PORT: int = 5432
    PROVISIONING_DATABASE_URL: str = Field(
        default="postgresql+asyncpg://vkr36_admin:change_me_local_only@127.0.0.1:5432/postgres"
    )

    # Local secret file for tenant DB passwords so they survive a restart (git-ignored).
    # Set to "" to disable and supply each credential_ref through the environment instead.
    TENANT_SECRETS_FILE: str = ".tenant_secrets.json"
    # Encrypts tenant DB passwords stored in the master DB. Required in production, where local files
    # may not survive a restart. To rotate, put the new key first: "new-key,old-key".
    TENANT_SECRETS_KEY: str = Field(default="", validate_default=True)

    # Conservative pool settings for Intel Core i3 / 8 GB RAM
    DATABASE_POOL_SIZE: int = Field(default=2, ge=1, le=20)
    DATABASE_MAX_OVERFLOW: int = Field(default=2, ge=0, le=20)
    DATABASE_POOL_TIMEOUT: int = Field(default=30, ge=5, le=120)
    TENANT_ENGINE_CACHE_MAX: int = Field(default=16, ge=1, le=128)
    TENANT_ENGINE_IDLE_TTL_SECONDS: int = Field(default=600, ge=60, le=86400)

    LOG_LEVEL: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    CORS_ALLOWED_ORIGINS: list[str] = Field(default_factory=lambda: ["http://localhost:3000", "http://127.0.0.1:3000"])
    TRUSTED_PROXIES: list[str] = Field(default_factory=list)

    # --- Phase 03: Authentication, JWT, Session, CSRF & Email ---
    AUTH_JWT_SECRET: str = Field(default="dev-only-insecure-placeholder-override-in-env-min-32b")
    AUTH_JWT_ALGORITHM: Literal["HS256"] = "HS256"
    AUTH_JWT_ISSUER: str = "vkr36"
    AUTH_JWT_AUDIENCE: str = "vkr36-api"

    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=15, ge=5, le=60)
    REFRESH_TOKEN_EXPIRE_DAYS: int = Field(default=7, ge=1, le=30)
    EMAIL_VERIFICATION_EXPIRE_HOURS: int = Field(default=24, ge=1, le=72)
    PASSWORD_RESET_EXPIRE_MINUTES: int = Field(default=30, ge=5, le=120)

    AUTH_COOKIE_SECURE: bool = False
    AUTH_COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"
    AUTH_CSRF_ENABLED: bool = True

    EMAIL_PROVIDER: Literal["resend", "smtp", "test"] = "resend"
    EMAIL_ENABLED: bool = False
    RESEND_API_KEY: str = ""
    EMAIL_FROM: str = "VKR36 Security <no-reply@vkr36.akashavyom.in>"
    EMAIL_REPLY_TO: str = "support@akashavyom.in"

    SMTP_HOST: str = ""
    SMTP_PORT: int = Field(default=587, ge=1, le=65535)
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = Field(default="", repr=False)
    SMTP_USE_TLS: bool = True
    SMTP_USE_SSL: bool = False

    AUTH_RATE_LIMIT_ENABLED: bool = True

    # --- Sarvam AI (voice and language). Without a key, voice stays off and the ERP works normally. ---
    SARVAM_API_KEY: str = Field(default="", repr=False)
    # --- Google Gemini (voice and language). Used first when a business chooses "auto". ---
    GEMINI_API_KEY: str = Field(default="", repr=False)
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    GEMINI_TTS_MODEL: str = "gemini-3.8-flash-lite-tts"
    # Highest number of AI requests (Gemini and Sarvam together) one business can use in a day,
    # whatever its own setting says.
    SARVAM_DAILY_LIMIT_PER_BUSINESS: int = Field(default=200, ge=0, le=100_000)

    # --- Phase 04: Provisioning Capacity & Invitations ---
    MAX_PROVISIONED_TENANTS: int = Field(default=10, ge=1, le=500)
    PROVISIONING_ENABLED: bool = True
    INVITATION_EXPIRE_HOURS: int = Field(default=72, ge=1, le=336)
    ONBOARDING_DRAFT_EXPIRE_DAYS: int = Field(default=14, ge=1, le=90)

    @field_validator("DEBUG")
    @classmethod
    def disallow_debug_in_production(cls, v: bool, info) -> bool:
        if info.data.get("APP_ENV") == "production" and v:
            raise ValueError("DEBUG must be false when APP_ENV is production.")
        return v

    @field_validator("CORS_ALLOWED_ORIGINS")
    @classmethod
    def validate_cors_in_production(cls, origins: list[str], info) -> list[str]:
        if info.data.get("APP_ENV") == "production" and "*" in origins:
            raise ValueError("Wildcard CORS origins are forbidden in production.")
        return origins

    @field_validator("AUTH_JWT_SECRET")
    @classmethod
    def validate_jwt_secret(cls, v: str, info) -> str:
        if info.data.get("APP_ENV") == "production":
            if len(v) < 32 or "dev-only" in v or "CHANGE_ME" in v:
                raise ValueError("Production requires a strong random AUTH_JWT_SECRET (>= 32 chars).")
        return v

    @field_validator("TENANT_SECRETS_KEY")
    @classmethod
    def validate_tenant_secrets_key(cls, v: str, info) -> str:
        keys = [k.strip() for k in v.split(",") if k.strip()]
        if info.data.get("APP_ENV") == "production" and not keys:
            raise ValueError("Production requires TENANT_SECRETS_KEY.")
        if any(len(k) < 32 for k in keys):
            raise ValueError("Each TENANT_SECRETS_KEY must have at least 32 characters.")
        return v

    @field_validator("MASTER_DATABASE_URL")
    @classmethod
    def validate_master_dsn(cls, v: str) -> str:
        if not (v.startswith("postgresql+asyncpg://") or v.startswith("postgresql+psycopg://")):
            raise ValueError("MASTER_DATABASE_URL must use postgresql+asyncpg:// or postgresql+psycopg://.")
        return v


@lru_cache
def get_settings() -> Settings:
    return Settings()
