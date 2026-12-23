"""Authentication security audit logging (never stores raw tokens or passwords)."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.logging import request_id_ctx
from app.models.master.models import AuthAuditLog


async def record_auth_event(
    session: AsyncSession,
    *,
    event_type: str,
    outcome: str,
    user_id: uuid.UUID | None = None,
    tenant_id: uuid.UUID | None = None,
    metadata: dict | None = None,
) -> None:
    entry = AuthAuditLog(
        event_type=event_type,
        request_id=request_id_ctx.get(),
        user_id=user_id,
        tenant_id=tenant_id,
        outcome=outcome,
        metadata_json=metadata,
    )
    session.add(entry)
    await session.flush()
