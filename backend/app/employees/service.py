"""Employee invitation and workspace membership service with anti-escalation & owner protection."""

import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.constants import EMPLOYEE_ASSIGNABLE_ROLES, PlatformRoleCode
from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError, ValidationFailure
from app.models.master.models import (
    PlatformAuditLog,
    PlatformRole,
    Tenant,
    TenantInvitation,
    TenantMembership,
    User,
)
from app.notifications.email_service import EmailMessage, EmailService
from app.tenancy.context import TrustedTenantContext


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


class EmployeeService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def list_employees(self, tenant_id: uuid.UUID) -> list[dict]:
        stmt = (
            select(TenantMembership, User, PlatformRole.code)
            .join(User, User.id == TenantMembership.user_id)
            .join(PlatformRole, PlatformRole.id == TenantMembership.platform_role_id)
            .where(TenantMembership.tenant_id == tenant_id)
            .order_by(TenantMembership.created_at.asc())
        )
        rows = (await self._session.execute(stmt)).all()
        return [
            {
                "membership_id": str(mem.id),
                "user_id": str(user.id),
                "full_name": user.full_name,
                "email": user.email,
                "role_code": role_code,
                "status": "active" if mem.is_active else "suspended",
                "joined_at": mem.created_at,
                "created_at": mem.created_at,
            }
            for mem, user, role_code in rows
        ]

    async def list_invitations(self, tenant_id: uuid.UUID) -> list[TenantInvitation]:
        stmt = (
            select(TenantInvitation)
            .where(TenantInvitation.tenant_id == tenant_id)
            .order_by(TenantInvitation.created_at.desc())
        )
        return list((await self._session.execute(stmt)).scalars().all())

    async def create_invitation(
        self,
        *,
        ctx: TrustedTenantContext,
        email: str,
        role_code: str,
    ) -> TenantInvitation:
        norm_role = role_code.strip().lower()
        if norm_role not in EMPLOYEE_ASSIGNABLE_ROLES:
            raise ValidationFailure(
                f"Role '{role_code}' cannot be assigned via employee invitation.",
                code="INVALID_INVITATION_ROLE",
            )
        norm_email = email.strip().lower()

        existing_user = (await self._session.execute(select(User).where(User.email == norm_email))).scalar_one_or_none()
        if existing_user is not None:
            existing_mem = (
                await self._session.execute(
                    select(TenantMembership).where(
                        TenantMembership.tenant_id == ctx.tenant_id,
                        TenantMembership.user_id == existing_user.id,
                    )
                )
            ).scalar_one_or_none()
            if existing_mem is not None:
                raise ConflictError("User already belongs to this workspace.", code="DUPLICATE_MEMBERSHIP")

        pending_inv = (
            await self._session.execute(
                select(TenantInvitation).where(
                    TenantInvitation.tenant_id == ctx.tenant_id,
                    TenantInvitation.invitee_email == norm_email,
                    TenantInvitation.status == "pending",
                )
            )
        ).scalar_one_or_none()
        if pending_inv is not None:
            pending_inv.status = "revoked"
            pending_inv.revoked_at = datetime.now(UTC)

        settings = get_settings()
        raw_token = secrets.token_urlsafe(32)
        inv = TenantInvitation(
            tenant_id=ctx.tenant_id,
            invitee_email=norm_email,
            role_code=norm_role,
            token_hash=_hash_token(raw_token),
            status="pending",
            invited_by_user_id=ctx.user_id,
            expires_at=datetime.now(UTC) + timedelta(hours=settings.INVITATION_EXPIRE_HOURS),
        )
        self._session.add(inv)
        self._session.add(
            PlatformAuditLog(
                actor_user_id=ctx.user_id,
                tenant_id=ctx.tenant_id,
                action="employee_invitation_created",
                details={"email": norm_email, "role_code": norm_role},
            )
        )
        await self._session.commit()
        await self._session.refresh(inv)

        await self._dispatch_invitation_email(norm_email, ctx.business_name, norm_role, raw_token)
        return inv

    async def resend_invitation(self, *, ctx: TrustedTenantContext, invitation_id: uuid.UUID) -> TenantInvitation:
        inv = (
            await self._session.execute(
                select(TenantInvitation).where(
                    TenantInvitation.id == invitation_id,
                    TenantInvitation.tenant_id == ctx.tenant_id,
                )
            )
        ).scalar_one_or_none()
        if inv is None:
            raise NotFoundError("Invitation not found.", code="INVITATION_NOT_FOUND")
        if inv.status != "pending":
            raise ValidationFailure(
                f"Cannot resend invitation in status '{inv.status}'.", code="INVALID_INVITATION_STATE"
            )

        settings = get_settings()
        raw_token = secrets.token_urlsafe(32)
        inv.token_hash = _hash_token(raw_token)
        inv.expires_at = datetime.now(UTC) + timedelta(hours=settings.INVITATION_EXPIRE_HOURS)
        inv.last_sent_at = datetime.now(UTC)
        self._session.add(
            PlatformAuditLog(
                actor_user_id=ctx.user_id,
                tenant_id=ctx.tenant_id,
                action="employee_invitation_resent",
                details={"invitation_id": str(inv.id), "email": inv.invitee_email},
            )
        )
        await self._session.commit()
        await self._dispatch_invitation_email(inv.invitee_email, ctx.business_name, inv.role_code, raw_token)
        return inv

    async def revoke_invitation(self, *, ctx: TrustedTenantContext, invitation_id: uuid.UUID) -> TenantInvitation:
        inv = (
            await self._session.execute(
                select(TenantInvitation).where(
                    TenantInvitation.id == invitation_id,
                    TenantInvitation.tenant_id == ctx.tenant_id,
                )
            )
        ).scalar_one_or_none()
        if inv is None:
            raise NotFoundError("Invitation not found.", code="INVITATION_NOT_FOUND")
        inv.status = "revoked"
        inv.revoked_at = datetime.now(UTC)
        self._session.add(
            PlatformAuditLog(
                actor_user_id=ctx.user_id,
                tenant_id=ctx.tenant_id,
                action="employee_invitation_revoked",
                details={"invitation_id": str(inv.id), "email": inv.invitee_email},
            )
        )
        await self._session.commit()
        return inv

    async def accept_invitation(self, *, user: User, raw_token: str) -> dict:
        if user.email_verified_at is None or user.status != "active":
            raise ForbiddenError("Verified active account required to accept invitation.", code="EMAIL_NOT_VERIFIED")

        token_hash = _hash_token(raw_token.strip())
        inv = (
            await self._session.execute(select(TenantInvitation).where(TenantInvitation.token_hash == token_hash))
        ).scalar_one_or_none()
        if inv is None or inv.status != "pending":
            raise ValidationFailure("Invalid or already used invitation token.", code="INVALID_INVITATION_TOKEN")
        if inv.expires_at <= datetime.now(UTC):
            inv.status = "expired"
            await self._session.commit()
            raise ValidationFailure("Invitation token has expired.", code="INVITATION_EXPIRED")
        if inv.invitee_email.lower() != user.email.lower():
            raise ForbiddenError(
                "Invitation was issued for a different email address.", code="INVITATION_EMAIL_MISMATCH"
            )

        tenant = (await self._session.execute(select(Tenant).where(Tenant.id == inv.tenant_id))).scalar_one_or_none()
        if tenant is None or tenant.status != "active":
            raise ValidationFailure("Target workspace is not active.", code="TENANT_NOT_ACTIVE")

        p_role = (
            await self._session.execute(select(PlatformRole).where(PlatformRole.code == inv.role_code))
        ).scalar_one()

        now = datetime.now(UTC)
        mem = (
            await self._session.execute(
                select(TenantMembership).where(
                    TenantMembership.tenant_id == inv.tenant_id,
                    TenantMembership.user_id == user.id,
                )
            )
        ).scalar_one_or_none()
        if mem is None:
            mem = TenantMembership(
                user_id=user.id,
                tenant_id=inv.tenant_id,
                platform_role_id=p_role.id,
                is_active=True,
            )
            self._session.add(mem)
        else:
            mem.platform_role_id = p_role.id
            mem.is_active = True

        inv.status = "accepted"
        inv.accepted_at = now
        self._session.add(
            PlatformAuditLog(
                actor_user_id=user.id,
                tenant_id=inv.tenant_id,
                action="employee_invitation_accepted",
                details={"invitation_id": str(inv.id), "role_code": inv.role_code},
            )
        )
        await self._session.commit()
        await self._session.refresh(mem)
        return {
            "membership_id": str(mem.id),
            "tenant_id": str(mem.tenant_id),
            "role_code": inv.role_code,
            "status": "active",
        }

    async def update_role(
        self,
        *,
        ctx: TrustedTenantContext,
        membership_id: uuid.UUID,
        new_role_code: str,
    ) -> dict:
        norm_role = new_role_code.strip().lower()
        if norm_role not in EMPLOYEE_ASSIGNABLE_ROLES:
            raise ValidationFailure(f"Role '{new_role_code}' cannot be assigned here.", code="INVALID_ROLE")

        mem, old_role = await self._get_membership(ctx.tenant_id, membership_id)
        if mem.user_id == ctx.user_id:
            raise ForbiddenError("Users cannot modify their own workspace role.", code="SELF_ROLE_CHANGE_DENIED")
        if old_role == PlatformRoleCode.BUSINESS_OWNER.value:
            await self._ensure_other_active_owner(ctx.tenant_id, mem.id)

        p_role = (await self._session.execute(select(PlatformRole).where(PlatformRole.code == norm_role))).scalar_one()
        mem.platform_role_id = p_role.id
        self._session.add(
            PlatformAuditLog(
                actor_user_id=ctx.user_id,
                tenant_id=ctx.tenant_id,
                action="employee_role_updated",
                details={"membership_id": str(mem.id), "from_role": old_role, "to_role": norm_role},
            )
        )
        await self._session.commit()
        return {"membership_id": str(mem.id), "role_code": norm_role}

    async def change_status(
        self,
        *,
        ctx: TrustedTenantContext,
        membership_id: uuid.UUID,
        target_status: str,
    ) -> dict:
        mem, role_code = await self._get_membership(ctx.tenant_id, membership_id)
        if mem.user_id == ctx.user_id:
            raise ForbiddenError(
                "Users cannot suspend or revoke their own membership.", code="SELF_STATUS_CHANGE_DENIED"
            )
        if role_code == PlatformRoleCode.BUSINESS_OWNER.value and target_status != "active":
            await self._ensure_other_active_owner(ctx.tenant_id, mem.id)

        old_status = "active" if mem.is_active else "suspended"
        if target_status == "revoked":
            await self._session.delete(mem)
        else:
            mem.is_active = target_status == "active"
        self._session.add(
            PlatformAuditLog(
                actor_user_id=ctx.user_id,
                tenant_id=ctx.tenant_id,
                action=f"employee_membership_{target_status}",
                details={"membership_id": str(mem.id), "from_status": old_status, "to_status": target_status},
            )
        )
        await self._session.commit()
        return {"membership_id": str(mem.id), "status": target_status}

    async def _get_membership(self, tenant_id: uuid.UUID, membership_id: uuid.UUID) -> tuple[TenantMembership, str]:
        row = (
            await self._session.execute(
                select(TenantMembership, PlatformRole.code)
                .join(PlatformRole, PlatformRole.id == TenantMembership.platform_role_id)
                .where(
                    TenantMembership.id == membership_id,
                    TenantMembership.tenant_id == tenant_id,
                )
            )
        ).first()
        if row is None:
            raise NotFoundError("Workspace membership not found.", code="MEMBERSHIP_NOT_FOUND")
        return row[0], row[1]

    async def _ensure_other_active_owner(self, tenant_id: uuid.UUID, excluding_membership_id: uuid.UUID) -> None:
        owner_role = (
            await self._session.execute(
                select(PlatformRole).where(PlatformRole.code == PlatformRoleCode.BUSINESS_OWNER.value)
            )
        ).scalar_one()
        other_owners = (
            await self._session.execute(
                select(func.count(TenantMembership.id)).where(
                    TenantMembership.tenant_id == tenant_id,
                    TenantMembership.platform_role_id == owner_role.id,
                    TenantMembership.is_active.is_(True),
                    TenantMembership.id != excluding_membership_id,
                )
            )
        ).scalar_one()
        if other_owners < 1:
            raise ConflictError(
                "Cannot demote, suspend, or remove the last active Business Owner.",
                code="LAST_OWNER_PROTECTED",
            )

    async def _dispatch_invitation_email(
        self, to_email: str, business_name: str, role_code: str, raw_token: str
    ) -> None:
        settings = get_settings()
        accept_url = f"{settings.FRONTEND_URL.rstrip('/')}/workspaces?invite_token={raw_token}"
        provider = EmailService()._get_provider()
        if provider is None:
            return
        await provider.send(
            EmailMessage(
                to=to_email,
                subject=f"Invitation to join {business_name} on VKR36",
                html_body=(
                    f"<p>You have been invited to join <strong>{business_name}</strong> as "
                    f"<strong>{role_code.replace('_', ' ').title()}</strong>.</p>"
                    f'<p><a href="{accept_url}">Accept Invitation</a></p>'
                ),
                text_body=f"You were invited to join {business_name} ({role_code}). Accept: {accept_url}",
            )
        )
