"""Authentication, session, recovery, and workspace selection router (/api/v1/auth)."""

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.audit import record_auth_event
from app.auth.cookies import (
    REFRESH_COOKIE_NAME,
    clear_auth_cookies,
    set_auth_cookies,
    verify_csrf_if_cookie_auth,
)
from app.auth.dependencies import AuthenticatedPrincipal, get_current_principal
from app.auth.schemas import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResendVerificationRequest,
    ResetPasswordRequest,
    SelectWorkspaceRequest,
    SessionOut,
    UserIdentityOut,
    VerifyEmailRequest,
)
from app.auth.service import AuthService
from app.auth.tokens import AuthenticationError
from app.core.config import get_settings
from app.database.session import get_master_session
from app.models.master.models import AuthSession, Industry, PlatformRole, Tenant, TenantMembership
from app.tenancy.context import resolve_trusted_tenant_context

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _client_ip(request: Request) -> str | None:
    settings = get_settings()
    if request.client and request.client.host in settings.TRUSTED_PROXIES:
        fwd = request.headers.get("X-Forwarded-For")
        if fwd:
            return fwd.split(",")[0].strip()
    return request.client.host if request.client else None


def _req_id(request: Request) -> str:
    return getattr(request.state, "request_id", "-")


@router.post("/register", status_code=status.HTTP_202_ACCEPTED)
async def register(
    body: RegisterRequest,
    request: Request,
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = AuthService(session)
    msg = await svc.register_user(
        full_name=body.full_name,
        email=body.email,
        mobile_number=body.mobile_number,
        password=body.password,
        confirm_password=body.confirm_password,
        preferred_language=body.preferred_language,
        accept_terms=body.accept_terms,
        ip_address=_client_ip(request),
    )
    return {"success": True, "data": {"message": msg}, "request_id": _req_id(request)}


@router.post("/verify-email")
async def verify_email(
    body: VerifyEmailRequest,
    request: Request,
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = AuthService(session)
    await svc.verify_email(raw_token=body.token)
    return {
        "success": True,
        "data": {"message": "Email verified successfully. You may now sign in."},
        "request_id": _req_id(request),
    }


@router.post("/resend-verification")
async def resend_verification(
    body: ResendVerificationRequest,
    request: Request,
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = AuthService(session)
    msg = await svc.resend_verification(email=body.email, ip_address=_client_ip(request))
    return {"success": True, "data": {"message": msg}, "request_id": _req_id(request)}


@router.post("/login")
async def login(
    body: LoginRequest,
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = AuthService(session)
    user, auth_session, access_token, refresh_token = await svc.login(
        email=body.email,
        password=body.password,
        ip_address=_client_ip(request),
        user_agent=request.headers.get("User-Agent"),
    )
    set_auth_cookies(
        response,
        access_token=access_token,
        refresh_token=refresh_token,
        remember_me=body.remember_me,
    )
    return {
        "success": True,
        "data": {
            "user": UserIdentityOut(
                id=str(user.id),
                email=user.email,
                full_name=user.full_name,
                status=user.status,
                preferred_language=user.preferred_language,
                email_verified_at=user.email_verified_at,
                last_login_at=user.last_login_at,
            ).model_dump(mode="json"),
            "session_id": str(auth_session.id),
        },
        "request_id": _req_id(request),
    }


@router.post("/refresh")
async def refresh(
    request: Request,
    response: Response,
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    verify_csrf_if_cookie_auth(request)
    raw_refresh = request.cookies.get(REFRESH_COOKIE_NAME)
    if not raw_refresh:
        raise AuthenticationError("Missing refresh token")
    svc = AuthService(session)
    access_token, new_refresh = await svc.refresh_tokens(
        raw_refresh_token=raw_refresh,
        ip_address=_client_ip(request),
    )
    set_auth_cookies(response, access_token=access_token, refresh_token=new_refresh, remember_me=True)
    return {"success": True, "data": {"refreshed": True}, "request_id": _req_id(request)}


@router.post("/logout")
async def logout(
    request: Request,
    response: Response,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = AuthService(session)
    await svc.revoke_session(user_id=principal.user.id, session_id=principal.session.id, reason="logout")
    clear_auth_cookies(response)
    return {"success": True, "data": {"logged_out": True}, "request_id": _req_id(request)}


@router.post("/logout-all")
async def logout_all(
    request: Request,
    response: Response,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = AuthService(session)
    await svc.revoke_all_sessions(user_id=principal.user.id, reason="logout_all")
    clear_auth_cookies(response)
    return {"success": True, "data": {"logged_out_all": True}, "request_id": _req_id(request)}


@router.get("/me")
async def me(
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
) -> dict:
    u = principal.user
    return {
        "success": True,
        "data": UserIdentityOut(
            id=str(u.id),
            email=u.email,
            full_name=u.full_name,
            status=u.status,
            preferred_language=u.preferred_language,
            email_verified_at=u.email_verified_at,
            last_login_at=u.last_login_at,
            platform_roles=list(principal.platform_roles),
        ).model_dump(mode="json"),
        "request_id": _req_id(request),
    }


@router.post("/forgot-password")
async def forgot_password(
    body: ForgotPasswordRequest,
    request: Request,
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = AuthService(session)
    msg = await svc.forgot_password(email=body.email, ip_address=_client_ip(request))
    return {"success": True, "data": {"message": msg}, "request_id": _req_id(request)}


@router.post("/reset-password")
async def reset_password(
    body: ResetPasswordRequest,
    request: Request,
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = AuthService(session)
    await svc.reset_password(
        raw_token=body.token,
        new_password=body.new_password,
        confirm_password=body.confirm_password,
        ip_address=_client_ip(request),
    )
    return {
        "success": True,
        "data": {"message": "Password reset complete. Please sign in with your new password."},
        "request_id": _req_id(request),
    }


@router.post("/change-password")
async def change_password(
    body: ChangePasswordRequest,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = AuthService(session)
    await svc.change_password(
        user=principal.user,
        current_password=body.current_password,
        new_password=body.new_password,
        confirm_password=body.confirm_password,
    )
    return {"success": True, "data": {"message": "Password updated successfully."}, "request_id": _req_id(request)}


@router.get("/sessions")
async def list_sessions(
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    now = datetime.now(UTC)
    rows = (
        (
            await session.execute(
                select(AuthSession)
                .where(
                    AuthSession.user_id == principal.user.id,
                    AuthSession.revoked_at.is_(None),
                    AuthSession.expires_at > now,
                )
                .order_by(AuthSession.last_activity_at.desc())
            )
        )
        .scalars()
        .all()
    )
    items = [
        SessionOut(
            id=str(s.id),
            is_current=(s.id == principal.session.id),
            user_agent_summary=s.user_agent_summary,
            ip_address=s.ip_address,
            active_tenant_id=str(s.active_tenant_id) if s.active_tenant_id else None,
            created_at=s.created_at,
            last_activity_at=s.last_activity_at,
            expires_at=s.expires_at,
        ).model_dump(mode="json")
        for s in rows
    ]
    return {"success": True, "data": {"sessions": items}, "request_id": _req_id(request)}


@router.delete("/sessions/{session_id}")
async def revoke_other_session(
    session_id: uuid.UUID,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = AuthService(session)
    await svc.revoke_session(user_id=principal.user.id, session_id=session_id, reason="user_revoked")
    return {"success": True, "data": {"revoked": True}, "request_id": _req_id(request)}


@router.get("/workspaces")
async def list_authorized_workspaces(
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    stmt = (
        select(Tenant, TenantMembership, PlatformRole, Industry)
        .join(TenantMembership, TenantMembership.tenant_id == Tenant.id)
        .join(PlatformRole, PlatformRole.id == TenantMembership.platform_role_id)
        .join(Industry, Industry.id == Tenant.industry_id)
        .where(
            TenantMembership.user_id == principal.user.id,
            TenantMembership.is_active.is_(True),
        )
    )
    rows = (await session.execute(stmt)).all()
    workspaces = [
        {
            "id": t.tenant_code,
            "tenant_uuid": str(t.id),
            "name": t.business_name,
            "industry": ind.code.lower(),
            "role": r.code,
            "status": t.status,
        }
        for t, _m, r, ind in rows
    ]
    return {"success": True, "data": {"workspaces": workspaces}, "request_id": _req_id(request)}


@router.post("/select-workspace")
async def select_workspace(
    body: SelectWorkspaceRequest,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    ctx = await resolve_trusted_tenant_context(session, principal, body.tenant_code)
    principal.session.active_tenant_id = ctx.tenant_id
    await record_auth_event(
        session,
        event_type="workspace_selected",
        outcome="success",
        user_id=principal.user.id,
        tenant_id=ctx.tenant_id,
    )
    await session.commit()
    return {
        "success": True,
        "data": {
            "tenant_code": ctx.tenant_code,
            "business_name": ctx.business_name,
            "role": ctx.role_code,
            "permissions": sorted(ctx.permissions),
        },
        "request_id": _req_id(request),
    }


@router.get("/workspace-context")
async def workspace_context(
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    if principal.session.active_tenant_id is None:
        return {"success": True, "data": {"workspace": None}, "request_id": _req_id(request)}

    tenant = (
        await session.execute(select(Tenant).where(Tenant.id == principal.session.active_tenant_id))
    ).scalar_one_or_none()
    if tenant is None:
        return {"success": True, "data": {"workspace": None}, "request_id": _req_id(request)}

    ctx = await resolve_trusted_tenant_context(session, principal, tenant.tenant_code)
    return {
        "success": True,
        "data": {
            "workspace": {
                "tenant_code": ctx.tenant_code,
                "business_name": ctx.business_name,
                "role": ctx.role_code,
                "permissions": sorted(ctx.permissions),
            }
        },
        "request_id": _req_id(request),
    }
