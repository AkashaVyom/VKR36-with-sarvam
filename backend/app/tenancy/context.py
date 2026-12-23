"""Immutable TrustedTenantContext and server-side membership validation."""

import uuid
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import AuthenticatedPrincipal
from app.authorization.permissions import get_permissions_for_role
from app.core.exceptions import TenantResolutionError
from app.core.logging import request_id_ctx, tenant_id_ctx
from app.database.registry import TenantDbConfig, resolve_active_tenant_db
from app.models.master.models import PlatformRole, Tenant, TenantMembership


@dataclass(frozen=True)
class TrustedTenantContext:
    user_id: uuid.UUID
    session_id: uuid.UUID
    tenant_id: uuid.UUID
    tenant_code: str
    business_name: str
    membership_id: uuid.UUID
    role_code: str
    permissions: frozenset[str]
    db_config: TenantDbConfig
    request_id: str


async def resolve_trusted_tenant_context(
    master_session: AsyncSession,
    principal: AuthenticatedPrincipal,
    tenant_code: str,
) -> TrustedTenantContext:
    """
    Construct TrustedTenantContext strictly from validated master membership + active tenant DB.
    Rejects unknown, inactive, unprovisioned, or non-member tenants (fail closed).
    """
    normalized = tenant_code.strip().lower()
    if not normalized:
        raise TenantResolutionError("Workspace identifier is required.")

    stmt = (
        select(Tenant, TenantMembership, PlatformRole)
        .join(TenantMembership, TenantMembership.tenant_id == Tenant.id)
        .join(PlatformRole, PlatformRole.id == TenantMembership.platform_role_id)
        .where(
            Tenant.tenant_code == normalized,
            TenantMembership.user_id == principal.user.id,
        )
    )
    row = (await master_session.execute(stmt)).first()
    if row is None:
        raise TenantResolutionError("Tenant not found or access denied.")

    tenant, membership, role = row
    if not membership.is_active or tenant.status != "active":
        raise TenantResolutionError("Tenant membership or workspace is inactive.")

    db_config = await resolve_active_tenant_db(master_session, tenant.tenant_code)
    permissions = get_permissions_for_role(role.code)
    tenant_id_ctx.set(tenant.tenant_code)

    return TrustedTenantContext(
        user_id=principal.user.id,
        session_id=principal.session.id,
        tenant_id=tenant.id,
        tenant_code=tenant.tenant_code,
        business_name=tenant.business_name,
        membership_id=membership.id,
        role_code=role.code,
        permissions=permissions,
        db_config=db_config,
        request_id=request_id_ctx.get(),
    )
