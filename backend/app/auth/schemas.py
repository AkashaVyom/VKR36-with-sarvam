"""Pydantic V2 request and response schemas for Phase 03 authentication."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    mobile_number: str | None = Field(default=None, max_length=24)
    password: str = Field(min_length=12, max_length=128)
    confirm_password: str = Field(min_length=12, max_length=128)
    preferred_language: Literal["en", "te", "hi"] = "en"
    accept_terms: bool


class VerifyEmailRequest(BaseModel):
    token: str = Field(min_length=16, max_length=256)


class ResendVerificationRequest(BaseModel):
    email: EmailStr


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    remember_me: bool = False


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=16, max_length=256)
    new_password: str = Field(min_length=12, max_length=128)
    confirm_password: str = Field(min_length=12, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=12, max_length=128)
    confirm_password: str = Field(min_length=12, max_length=128)


class SelectWorkspaceRequest(BaseModel):
    tenant_code: str = Field(min_length=2, max_length=32)


class UserIdentityOut(BaseModel):
    id: str
    email: str
    full_name: str
    status: str
    preferred_language: str
    email_verified_at: datetime | None
    last_login_at: datetime | None
    platform_roles: list[str] = Field(default_factory=list)


class SessionOut(BaseModel):
    id: str
    is_current: bool
    user_agent_summary: str | None
    ip_address: str | None
    active_tenant_id: str | None
    created_at: datetime
    last_activity_at: datetime
    expires_at: datetime
