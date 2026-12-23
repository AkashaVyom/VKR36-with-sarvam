"""Minimal protected platform & tenant endpoints demonstrating Phase 03 RBAC."""

import uuid

from fastapi import APIRouter, Depends, Request

from app.auth.dependencies import AuthenticatedPrincipal
from app.authorization.dependencies import (
    enforce_resource_owner,
    require_permission,
    require_platform_permission,
)
from app.tenancy.context import TrustedTenantContext

router = APIRouter(tags=["Protected Authorization"])


@router.get("/platform/overview")
async def platform_overview(
    request: Request,
    principal: AuthenticatedPrincipal = Depends(require_platform_permission("platform.tenants.read")),
) -> dict:
    return {
        "success": True,
        "data": {
            "admin_user_id": str(principal.user.id),
            "platform_roles": list(principal.platform_roles),
        },
        "request_id": getattr(request.state, "request_id", "-"),
    }


@router.get("/tenants/{tenant_code}/products-preview")
async def tenant_products_preview(
    request: Request,
    ctx: TrustedTenantContext = Depends(require_permission("products.read")),
) -> dict:
    return {
        "success": True,
        "data": {
            "tenant_code": ctx.tenant_code,
            "role": ctx.role_code,
            "authorized_permission": "products.read",
        },
        "request_id": getattr(request.state, "request_id", "-"),
    }


@router.get("/tenants/{tenant_code}/customer-orders/{owner_user_id}")
async def tenant_customer_order_ownership_check(
    owner_user_id: uuid.UUID,
    request: Request,
    ctx: TrustedTenantContext = Depends(require_permission("customer.orders.read_own")),
) -> dict:
    enforce_resource_owner(ctx, owner_user_id)
    return {
        "success": True,
        "data": {
            "tenant_code": ctx.tenant_code,
            "owner_user_id": str(owner_user_id),
        },
        "request_id": getattr(request.state, "request_id", "-"),
    }
