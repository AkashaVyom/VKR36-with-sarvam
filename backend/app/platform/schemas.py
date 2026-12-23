"""Pydantic schemas for Platform Super Admin APIs."""

from pydantic import BaseModel, Field


class TenantLifecycleActionRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=300)


class FeatureFlagUpdateRequest(BaseModel):
    enabled: bool


class TenantMigrationUpgradeRequest(BaseModel):
    target_revision: str = Field(default="head", min_length=2, max_length=64)
