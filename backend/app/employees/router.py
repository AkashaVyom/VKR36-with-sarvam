"""Employee invitation and workspace membership API router."""

import uuid

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import AuthenticatedPrincipal, get_current_principal
from app.authorization.dependencies import require_permission
from app.database.session import get_master_session
from app.employees.schemas import (
    AcceptInvitationRequest,
    CreateInvitationRequest,
    EmployeeOut,
    InvitationOut,
    UpdateEmployeeRoleRequest,
)
from app.employees.service import EmployeeService
from app.tenancy.context import TrustedTenantContext

router = APIRouter(tags=["Employees & Invitations"])


def _req_id(request: Request) -> str:
    return getattr(request.state, "request_id", "-")


@router.get("/tenants/{tenant_code}/employees")
async def list_employees(
    request: Request,
    ctx: TrustedTenantContext = Depends(require_permission("employees.read")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = EmployeeService(session)
    items = await svc.list_employees(ctx.tenant_id)
    return {
        "success": True,
        "data": {"employees": [EmployeeOut(**item).model_dump(mode="json") for item in items]},
        "request_id": _req_id(request),
    }


@router.get("/tenants/{tenant_code}/invitations")
async def list_invitations(
    request: Request,
    ctx: TrustedTenantContext = Depends(require_permission("employees.read")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = EmployeeService(session)
    invs = await svc.list_invitations(ctx.tenant_id)
    return {
        "success": True,
        "data": {
            "invitations": [
                InvitationOut(
                    id=str(i.id),
                    email=i.invitee_email,
                    role_code=i.role_code,
                    status=i.status,
                    expires_at=i.expires_at,
                    accepted_at=i.accepted_at,
                    created_at=i.created_at,
                ).model_dump(mode="json")
                for i in invs
            ]
        },
        "request_id": _req_id(request),
    }


@router.post("/tenants/{tenant_code}/invitations", status_code=status.HTTP_201_CREATED)
async def create_invitation(
    body: CreateInvitationRequest,
    request: Request,
    ctx: TrustedTenantContext = Depends(require_permission("employees.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = EmployeeService(session)
    inv = await svc.create_invitation(ctx=ctx, email=body.email, role_code=body.role_code)
    return {
        "success": True,
        "data": {
            "invitation": InvitationOut(
                id=str(inv.id),
                email=inv.invitee_email,
                role_code=inv.role_code,
                status=inv.status,
                expires_at=inv.expires_at,
                accepted_at=inv.accepted_at,
                created_at=inv.created_at,
            ).model_dump(mode="json")
        },
        "request_id": _req_id(request),
    }


@router.post("/tenants/{tenant_code}/invitations/{invitation_id}/resend")
async def resend_invitation(
    invitation_id: uuid.UUID,
    request: Request,
    ctx: TrustedTenantContext = Depends(require_permission("employees.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = EmployeeService(session)
    inv = await svc.resend_invitation(ctx=ctx, invitation_id=invitation_id)
    return {
        "success": True,
        "data": {"invitation_id": str(inv.id), "status": inv.status, "expires_at": inv.expires_at.isoformat()},
        "request_id": _req_id(request),
    }


@router.delete("/tenants/{tenant_code}/invitations/{invitation_id}")
async def revoke_invitation(
    invitation_id: uuid.UUID,
    request: Request,
    ctx: TrustedTenantContext = Depends(require_permission("employees.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = EmployeeService(session)
    inv = await svc.revoke_invitation(ctx=ctx, invitation_id=invitation_id)
    return {
        "success": True,
        "data": {"invitation_id": str(inv.id), "status": inv.status},
        "request_id": _req_id(request),
    }


@router.post("/invitations/accept")
async def accept_invitation(
    body: AcceptInvitationRequest,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = EmployeeService(session)
    data = await svc.accept_invitation(user=principal.user, raw_token=body.token)
    return {
        "success": True,
        "data": data,
        "request_id": _req_id(request),
    }


@router.patch("/tenants/{tenant_code}/employees/{membership_id}/role")
async def update_employee_role(
    membership_id: uuid.UUID,
    body: UpdateEmployeeRoleRequest,
    request: Request,
    ctx: TrustedTenantContext = Depends(require_permission("employees.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = EmployeeService(session)
    data = await svc.update_role(ctx=ctx, membership_id=membership_id, new_role_code=body.role_code)
    return {
        "success": True,
        "data": data,
        "request_id": _req_id(request),
    }


@router.post("/tenants/{tenant_code}/employees/{membership_id}/suspend")
async def suspend_employee(
    membership_id: uuid.UUID,
    request: Request,
    ctx: TrustedTenantContext = Depends(require_permission("employees.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = EmployeeService(session)
    data = await svc.change_status(ctx=ctx, membership_id=membership_id, target_status="suspended")
    return {
        "success": True,
        "data": data,
        "request_id": _req_id(request),
    }


@router.post("/tenants/{tenant_code}/employees/{membership_id}/reactivate")
async def reactivate_employee(
    membership_id: uuid.UUID,
    request: Request,
    ctx: TrustedTenantContext = Depends(require_permission("employees.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = EmployeeService(session)
    data = await svc.change_status(ctx=ctx, membership_id=membership_id, target_status="active")
    return {
        "success": True,
        "data": data,
        "request_id": _req_id(request),
    }


@router.delete("/tenants/{tenant_code}/employees/{membership_id}")
async def revoke_employee(
    membership_id: uuid.UUID,
    request: Request,
    ctx: TrustedTenantContext = Depends(require_permission("employees.manage")),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = EmployeeService(session)
    data = await svc.change_status(ctx=ctx, membership_id=membership_id, target_status="revoked")
    return {
        "success": True,
        "data": data,
        "request_id": _req_id(request),
    }
