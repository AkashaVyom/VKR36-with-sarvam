"""Tenant workspace profile, settings, feature flags, and industry metadata router."""

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.authorization.dependencies import require_permission
from app.database.session import get_master_session
from app.industries.registry import get_industry_definition, list_industry_definitions
from app.models.master.models import (
    FeatureFlag,
    Industry,
    PlatformAuditLog,
    Tenant,
    TenantFeatureFlag,
)
from app.tenancy.context import TrustedTenantContext

router = APIRouter(tags=["Tenant Workspace"])


def _req_id(request: Request) -> str:
    return getattr(request.state, "request_id", "-")


class UpdateTenantSettingsRequest(BaseModel):
    display_name: str | None = Field(default=None, min_length=2, max_length=200)


@router.get("/industries")
async def get_industries(request: Request) -> dict:
    return {"success": True, "data": {"industries": list_industry_definitions()}, "request_id": _req_id(request)}


@router.get("/tenants/{tenant_code}/profile")
async def get_tenant_profile(
    request: Request,
    ctx: TrustedTenantContext = Depends(require_permission("business.profile.read")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    row = (
        await session.execute(
            select(Tenant, Industry.code)
            .join(Industry, Industry.id == Tenant.industry_id)
            .where(Tenant.id == ctx.tenant_id)
        )
    ).first()
    tenant, industry_code = row
    return {
        "success": True,
        "data": {
            "tenant_id": str(tenant.id),
            "tenant_code": tenant.tenant_code,
            "business_name": tenant.business_name,
            "display_name": tenant.display_name or tenant.business_name,
            "industry_code": industry_code,
            "industry_config": get_industry_definition(industry_code),
            "status": tenant.status,
            "role_code": ctx.role_code,
            "permissions": sorted(ctx.permissions),
        },
        "request_id": _req_id(request),
    }


@router.patch("/tenants/{tenant_code}/settings")
async def update_tenant_settings(
    body: UpdateTenantSettingsRequest,
    request: Request,
    ctx: TrustedTenantContext = Depends(require_permission("business.settings.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    tenant = (await session.execute(select(Tenant).where(Tenant.id == ctx.tenant_id))).scalar_one()
    if body.display_name is not None:
        tenant.display_name = body.display_name.strip()
    session.add(
        PlatformAuditLog(
            actor_user_id=ctx.user_id,
            tenant_id=ctx.tenant_id,
            action="tenant_settings_updated",
            details={"display_name": tenant.display_name},
        )
    )
    await session.commit()
    return {
        "success": True,
        "data": {"tenant_code": tenant.tenant_code, "display_name": tenant.display_name},
        "request_id": _req_id(request),
    }


@router.get("/tenants/{tenant_code}/features")
async def get_tenant_features(
    request: Request,
    ctx: TrustedTenantContext = Depends(require_permission("business.profile.read")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    rows = (
        await session.execute(
            select(FeatureFlag, TenantFeatureFlag.enabled)
            .outerjoin(
                TenantFeatureFlag,
                (TenantFeatureFlag.flag_key == FeatureFlag.flag_key) & (TenantFeatureFlag.tenant_id == ctx.tenant_id),
            )
            .order_by(FeatureFlag.flag_key.asc())
        )
    ).all()
    return {
        "success": True,
        "data": {"features": {ff.flag_key: (ff.enabled if override is None else override) for ff, override in rows}},
        "request_id": _req_id(request),
    }
