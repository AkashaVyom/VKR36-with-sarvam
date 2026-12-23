"""Pydantic V2 schemas for 6-stage business onboarding drafts & provisioning jobs."""

import re
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator

GSTIN_REGEX = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$")


class BusinessInfoPayload(BaseModel):
    legal_name: str = Field(min_length=2, max_length=200)
    display_name: str | None = Field(default=None, max_length=200)
    business_type: str = Field(default="Proprietorship", max_length=64)
    business_email: EmailStr | None = None
    business_phone: str | None = Field(default=None, max_length=32)
    gstin: str | None = Field(default=None, max_length=20)
    address_line: str | None = Field(default=None, max_length=300)
    state: str | None = Field(default=None, max_length=80)
    district: str | None = Field(default=None, max_length=80)
    city: str = Field(min_length=2, max_length=100)
    postal_code: str | None = Field(default=None, max_length=16)

    @field_validator("gstin")
    @classmethod
    def validate_gstin_format(cls, v: str | None) -> str | None:
        if v is None or not v.strip():
            return None
        cleaned = v.strip().upper()
        if not GSTIN_REGEX.fullmatch(cleaned):
            raise ValueError("Invalid GSTIN format (15-character Indian GSTIN expected).")
        return cleaned


class BusinessConfigPayload(BaseModel):
    financial_year_start_month: int = Field(default=4, ge=1, le=12)
    currency: str = Field(default="INR", min_length=3, max_length=8)
    timezone: str = Field(default="Asia/Kolkata", min_length=3, max_length=64)
    preferred_language: Literal["en", "te", "hi"] = "en"
    preferred_ai_language: Literal["en", "te", "hi"] = "te"
    invoice_prefix: str = Field(default="INV", min_length=1, max_length=16)
    payment_terms_days: int = Field(default=15, ge=0, le=180)
    primary_branch_name: str = Field(default="Head Office", min_length=2, max_length=160)
    primary_warehouse_name: str = Field(default="Main Godown", min_length=2, max_length=160)


class CreateDraftRequest(BaseModel):
    business_info: dict = Field(default_factory=dict)
    industry_code: Literal["AGRO", "AQUA", "RETAIL"] | None = None
    business_config: dict = Field(default_factory=dict)


class UpdateDraftRequest(BaseModel):
    version: int = Field(ge=1)
    current_stage: int = Field(ge=1, le=6)
    business_info: dict | None = None
    industry_code: str | None = None
    business_config: dict | None = None


class OnboardingDraftOut(BaseModel):
    id: str
    current_stage: int
    status: str
    version: int
    business_info: dict
    industry_code: str | None
    business_config: dict
    tenant_id: str | None
    provisioning_job_id: str | None
    expires_at: datetime
    updated_at: datetime
