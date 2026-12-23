"""Request dependency combining a permission check with a session on that tenant's own database."""

from collections.abc import AsyncIterator
from dataclasses import dataclass
from datetime import date, datetime
from zoneinfo import ZoneInfo

from fastapi import Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.authorization.dependencies import require_permission
from app.core.logging import request_id_ctx
from app.database.connection_manager import tenant_connection_manager
from app.models.tenant.models import AuditLog, BusinessProfile
from app.tenancy.context import TrustedTenantContext


@dataclass(frozen=True)
class TenantAccess:
    ctx: TrustedTenantContext
    db: AsyncSession

    def audit(self, action: str, entity_type: str, entity_id: object, payload: dict | None = None) -> None:
        self.db.add(
            AuditLog(
                actor_user_id=self.ctx.user_id,
                action=action,
                entity_type=entity_type,
                entity_id=str(entity_id),
                payload=payload,
            )
        )


def tenant_access(permission: str):
    async def _dependency(
        ctx: TrustedTenantContext = Depends(require_permission(permission)),
    ) -> AsyncIterator[TenantAccess]:
        factory = await tenant_connection_manager.get_session_factory(ctx.db_config)
        async with factory() as db:
            yield TenantAccess(ctx=ctx, db=db)

    return _dependency


async def business_today(db: AsyncSession) -> date:
    """Today's date where the business operates, not where the server runs."""
    tz = (await db.execute(select(BusinessProfile.timezone).limit(1))).scalar_one_or_none()
    return datetime.now(ZoneInfo(tz or "Asia/Kolkata")).date()


def ok(data: object) -> dict:
    return {"success": True, "data": data, "request_id": request_id_ctx.get()}
