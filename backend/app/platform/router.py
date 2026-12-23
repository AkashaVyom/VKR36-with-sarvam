"""Platform Super Admin API router (/api/v1/platform)."""

import uuid

from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import AuthenticatedPrincipal
from app.authorization.dependencies import require_platform_permission
from app.database.session import get_master_session
from app.industries.registry import list_industry_definitions
from app.platform.schemas import (
    FeatureFlagUpdateRequest,
    TenantLifecycleActionRequest,
    TenantMigrationUpgradeRequest,
)
from app.platform.service import PlatformAdminService

router = APIRouter(prefix="/platform", tags=["Platform Super Admin"])


def _req_id(request: Request) -> str:
    return getattr(request.state, "request_id", "-")


@router.get("/overview")
async def platform_overview(
    request: Request,
    principal: AuthenticatedPrincipal = Depends(require_platform_permission("platform.tenants.read")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    data = await PlatformAdminService(session).get_overview()
    data["admin_user_id"] = str(principal.user.id)
    data["platform_roles"] = list(principal.platform_roles)
    return {"success": True, "data": data, "request_id": _req_id(request)}


@router.get("/health")
async def platform_health(
    request: Request,
    _: AuthenticatedPrincipal = Depends(require_platform_permission("platform.tenants.read")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    data = await PlatformAdminService(session).get_health()
    return {"success": True, "data": data, "request_id": _req_id(request)}


@router.get("/usage")
async def platform_usage(
    request: Request,
    _: AuthenticatedPrincipal = Depends(require_platform_permission("platform.tenants.read")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    data = await PlatformAdminService(session).get_usage()
    return {"success": True, "data": data, "request_id": _req_id(request)}


@router.get("/audit")
async def platform_audit(
    request: Request,
    limit: int = 100,
    _: AuthenticatedPrincipal = Depends(require_platform_permission("platform.audit.read")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    logs = await PlatformAdminService(session).list_audit_logs(limit=limit)
    return {"success": True, "data": {"logs": logs}, "request_id": _req_id(request)}


@router.get("/tenants")
async def list_tenants(
    request: Request,
    _: AuthenticatedPrincipal = Depends(require_platform_permission("platform.tenants.read")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    tenants = await PlatformAdminService(session).list_tenants()
    return {"success": True, "data": {"tenants": tenants}, "request_id": _req_id(request)}


@router.get("/tenants/{tenant_id}")
async def get_tenant_detail(
    tenant_id: uuid.UUID,
    request: Request,
    _: AuthenticatedPrincipal = Depends(require_platform_permission("platform.tenants.read")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    tenant = await PlatformAdminService(session).get_tenant_detail(tenant_id)
    return {"success": True, "data": {"tenant": tenant}, "request_id": _req_id(request)}


@router.post("/tenants/{tenant_id}/suspend")
async def suspend_tenant(
    tenant_id: uuid.UUID,
    body: TenantLifecycleActionRequest,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(require_platform_permission("platform.tenants.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    tenant = await PlatformAdminService(session).suspend_tenant(tenant_id, principal.user.id, body.reason)
    return {
        "success": True,
        "data": {"id": str(tenant.id), "tenant_code": tenant.tenant_code, "status": tenant.status},
        "request_id": _req_id(request),
    }


@router.post("/tenants/{tenant_id}/reactivate")
async def reactivate_tenant(
    tenant_id: uuid.UUID,
    body: TenantLifecycleActionRequest,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(require_platform_permission("platform.tenants.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    tenant = await PlatformAdminService(session).reactivate_tenant(tenant_id, principal.user.id, body.reason)
    return {
        "success": True,
        "data": {"id": str(tenant.id), "tenant_code": tenant.tenant_code, "status": tenant.status},
        "request_id": _req_id(request),
    }


@router.post("/tenants/{tenant_id}/archive")
async def archive_tenant(
    tenant_id: uuid.UUID,
    body: TenantLifecycleActionRequest,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(require_platform_permission("platform.tenants.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    tenant = await PlatformAdminService(session).archive_tenant(tenant_id, principal.user.id, body.reason)
    return {
        "success": True,
        "data": {"id": str(tenant.id), "tenant_code": tenant.tenant_code, "status": tenant.status},
        "request_id": _req_id(request),
    }


@router.get("/provisioning/jobs")
async def list_provisioning_jobs(
    request: Request,
    _: AuthenticatedPrincipal = Depends(require_platform_permission("platform.provisioning.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    jobs = await PlatformAdminService(session).list_provisioning_jobs()
    return {"success": True, "data": {"jobs": jobs}, "request_id": _req_id(request)}


@router.post("/provisioning/jobs/{job_id}/retry")
async def retry_provisioning_job(
    job_id: uuid.UUID,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(require_platform_permission("platform.provisioning.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    job = await PlatformAdminService(session).retry_provisioning_job(job_id, principal.user.id)
    return {
        "success": True,
        "data": {"job_id": str(job.id), "state": job.state, "progress_pct": job.progress_pct},
        "request_id": _req_id(request),
    }


@router.get("/users")
async def list_users(
    request: Request,
    _: AuthenticatedPrincipal = Depends(require_platform_permission("platform.users.read")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    users = await PlatformAdminService(session).list_users()
    return {"success": True, "data": {"users": users}, "request_id": _req_id(request)}


@router.post("/users/{user_id}/suspend")
async def suspend_user(
    user_id: uuid.UUID,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(require_platform_permission("platform.users.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    user = await PlatformAdminService(session).set_user_status(user_id, "suspended", principal.user.id)
    return {"success": True, "data": {"id": str(user.id), "status": user.status}, "request_id": _req_id(request)}


@router.post("/users/{user_id}/reactivate")
async def reactivate_user(
    user_id: uuid.UUID,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(require_platform_permission("platform.users.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    user = await PlatformAdminService(session).set_user_status(user_id, "active", principal.user.id)
    return {"success": True, "data": {"id": str(user.id), "status": user.status}, "request_id": _req_id(request)}


@router.get("/migrations")
async def list_migrations(
    request: Request,
    _: AuthenticatedPrincipal = Depends(require_platform_permission("platform.settings.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    data = await PlatformAdminService(session).list_migrations()
    return {"success": True, "data": data, "request_id": _req_id(request)}


@router.post("/migrations/{tenant_id}/upgrade")
async def upgrade_tenant_migration(
    tenant_id: uuid.UUID,
    body: TenantMigrationUpgradeRequest,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(require_platform_permission("platform.settings.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    run = await PlatformAdminService(session).upgrade_tenant_migration(
        tenant_id, principal.user.id, body.target_revision
    )
    return {
        "success": True,
        "data": {
            "run_id": str(run.id),
            "status": run.status,
            "to_revision": run.applied_revision or run.target_revision,
        },
        "request_id": _req_id(request),
    }


@router.get("/industries")
async def list_industries(
    request: Request,
    _: AuthenticatedPrincipal = Depends(require_platform_permission("platform.tenants.read")),
) -> dict:
    return {"success": True, "data": {"industries": list_industry_definitions()}, "request_id": _req_id(request)}


@router.get("/feature-flags")
async def list_feature_flags(
    request: Request,
    _: AuthenticatedPrincipal = Depends(require_platform_permission("platform.settings.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    flags = await PlatformAdminService(session).list_feature_flags()
    return {"success": True, "data": {"feature_flags": flags}, "request_id": _req_id(request)}


@router.patch("/feature-flags/{flag_key}")
async def update_feature_flag(
    flag_key: str,
    body: FeatureFlagUpdateRequest,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(require_platform_permission("platform.settings.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    flag = await PlatformAdminService(session).update_global_flag(flag_key, body.enabled, principal.user.id)
    return {
        "success": True,
        "data": {"key": flag.flag_key, "default_enabled": flag.enabled},
        "request_id": _req_id(request),
    }


@router.put("/tenants/{tenant_id}/feature-flags/{flag_key}")
async def update_tenant_feature_flag(
    tenant_id: uuid.UUID,
    flag_key: str,
    body: FeatureFlagUpdateRequest,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(require_platform_permission("platform.settings.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    res = await PlatformAdminService(session).set_tenant_flag(tenant_id, flag_key, body.enabled, principal.user.id)
    return {"success": True, "data": res, "request_id": _req_id(request)}
