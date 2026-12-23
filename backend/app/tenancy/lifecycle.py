"""Tenant lifecycle state machine (suspend, reactivate, archive)."""

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import TenantStatus
from app.core.exceptions import NotFoundError, ValidationFailure
from app.database.session import tenant_connection_manager
from app.models.master.models import (
    PlatformAuditLog,
    Tenant,
    TenantDatabase,
    TenantLifecycleEvent,
)

ALLOWED_LIFECYCLE_TRANSITIONS: dict[str, set[str]] = {
    TenantStatus.ACTIVE.value: {TenantStatus.SUSPENDED.value, TenantStatus.ARCHIVED.value},
    TenantStatus.SUSPENDED.value: {TenantStatus.ACTIVE.value, TenantStatus.ARCHIVED.value},
    TenantStatus.FAILED.value: {TenantStatus.ARCHIVED.value},
    TenantStatus.PENDING.value: {TenantStatus.ARCHIVED.value},
    TenantStatus.PROVISIONING.value: set(),
    TenantStatus.ARCHIVED.value: set(),
}


async def transition_tenant_status(
    master_session: AsyncSession,
    *,
    tenant_id: uuid.UUID,
    target_status: TenantStatus,
    actor_user_id: uuid.UUID,
    reason: str | None = None,
) -> Tenant:
    """Validate and apply a tenant lifecycle transition with audit & engine disposal."""
    tenant = (await master_session.execute(select(Tenant).where(Tenant.id == tenant_id))).scalar_one_or_none()
    if tenant is None:
        raise NotFoundError("Tenant not found.", code="TENANT_NOT_FOUND")

    from_status = tenant.status
    to_status = target_status.value
    allowed = ALLOWED_LIFECYCLE_TRANSITIONS.get(from_status, set())
    if to_status not in allowed:
        raise ValidationFailure(
            f"Cannot transition tenant from '{from_status}' to '{to_status}'.",
            code="INVALID_TENANT_TRANSITION",
        )

    db_meta = (
        await master_session.execute(select(TenantDatabase).where(TenantDatabase.tenant_id == tenant.id))
    ).scalar_one_or_none()

    now = datetime.now(UTC)
    tenant.status = to_status
    if to_status == TenantStatus.SUSPENDED.value:
        tenant.suspension_reason = (reason or "Suspended by platform administrator").strip()
        if db_meta is not None:
            db_meta.is_active = False
        await tenant_connection_manager.dispose_tenant(tenant.tenant_code)
    elif to_status == TenantStatus.ACTIVE.value:
        tenant.suspension_reason = None
        if not tenant.activated_at:
            tenant.activated_at = now
        if db_meta is not None:
            db_meta.is_active = True
    elif to_status == TenantStatus.ARCHIVED.value:
        tenant.archived_at = now
        if db_meta is not None:
            db_meta.is_active = False
        await tenant_connection_manager.dispose_tenant(tenant.tenant_code)

    master_session.add(
        TenantLifecycleEvent(
            tenant_id=tenant.id,
            from_status=from_status,
            to_status=to_status,
            reason=reason or f"Transitioned from {from_status} to {to_status}",
            actor_user_id=actor_user_id,
        )
    )
    master_session.add(
        PlatformAuditLog(
            actor_user_id=actor_user_id,
            tenant_id=tenant.id,
            action=f"tenant_status_{to_status}",
            details={"from_status": from_status, "to_status": to_status, "reason": reason},
        )
    )
    await master_session.commit()
    await master_session.refresh(tenant)
    return tenant
