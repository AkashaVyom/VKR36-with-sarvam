"""Reusable FastAPI RBAC, tenant context, and object-ownership dependencies."""

import uuid

from fastapi import Depends, Path, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import AuthenticatedPrincipal, get_current_principal
from app.authorization.permissions import get_permissions_for_role
from app.core.constants import PlatformRoleCode
from app.core.exceptions import Vkr36Error
from app.database.session import get_master_session
from app.tenancy.context import TrustedTenantContext, resolve_trusted_tenant_context


class AuthorizationError(Vkr36Error):
    def __init__(self, message: str = "Insufficient permissions", code: str = "FORBIDDEN") -> None:
        super().__init__(message, code=code, status_code=status.HTTP_403_FORBIDDEN)


def require_platform_permission(permission: str):
    async def _dependency(
        principal: AuthenticatedPrincipal = Depends(get_current_principal),
    ) -> AuthenticatedPrincipal:
        if PlatformRoleCode.PLATFORM_SUPER_ADMIN.value not in principal.platform_roles:
            raise AuthorizationError("Platform administrator privileges required")
        effective: set[str] = set()
        for role_code in principal.platform_roles:
            effective.update(get_permissions_for_role(role_code))
        if permission not in effective:
            raise AuthorizationError(f"Missing required platform permission: {permission}")
        return principal

    return _dependency


async def get_trusted_tenant_context(
    tenant_code: str = Path(..., min_length=2, max_length=32),
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    master_session: AsyncSession = Depends(get_master_session),
) -> TrustedTenantContext:
    return await resolve_trusted_tenant_context(master_session, principal, tenant_code)


def require_permission(permission: str):
    async def _dependency(
        ctx: TrustedTenantContext = Depends(get_trusted_tenant_context),
    ) -> TrustedTenantContext:
        if permission not in ctx.permissions:
            raise AuthorizationError(f"Missing required tenant permission: {permission}")
        return ctx

    return _dependency


def enforce_resource_owner(ctx: TrustedTenantContext, owner_user_id: uuid.UUID) -> None:
    """Object-level check: customers or restricted users can only access their own records."""
    if ctx.role_code == PlatformRoleCode.CUSTOMER.value and ctx.user_id != owner_user_id:
        raise AuthorizationError("Cannot access another customer's record")
