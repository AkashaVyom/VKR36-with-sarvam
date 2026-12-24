"""Platform Super Admin service layer."""

import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.constants import TenantStatus
from app.core.exceptions import ConflictError, NotFoundError
from app.database.session import tenant_connection_manager
from app.industries.registry import list_industry_definitions
from app.models.master.models import (
    AuthSession,
    FeatureFlag,
    Industry,
    PlatformAuditLog,
    ProvisioningJob,
    Tenant,
    TenantDatabase,
    TenantFeatureFlag,
    TenantLifecycleEvent,
    TenantMembership,
    TenantMigrationRun,
    UsageMetric,
    User,
)
from app.services.provisioning import TenantProvisioningService
from app.tenancy.lifecycle import transition_tenant_status
from app.tenancy.migration_manager import upgrade_tenant_and_record


class PlatformAdminService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_overview(self) -> dict:
        settings = get_settings()
        tenant_rows = (
            await self._session.execute(select(Tenant.status, func.count(Tenant.id)).group_by(Tenant.status))
        ).all()
        tenant_counts = {status: count for status, count in tenant_rows}
        total_tenants = sum(tenant_counts.values())
        active_or_prov = tenant_counts.get(TenantStatus.ACTIVE.value, 0) + tenant_counts.get(
            TenantStatus.PROVISIONING.value, 0
        )

        user_rows = (await self._session.execute(select(User.status, func.count(User.id)).group_by(User.status))).all()
        user_counts = {status: count for status, count in user_rows}
        total_users = sum(user_counts.values())

        job_rows = (
            await self._session.execute(
                select(ProvisioningJob.state, func.count(ProvisioningJob.id)).group_by(ProvisioningJob.state)
            )
        ).all()
        job_counts = {state: count for state, count in job_rows}

        return {
            "tenants": {
                "total": total_tenants,
                "active": tenant_counts.get(TenantStatus.ACTIVE.value, 0),
                "suspended": tenant_counts.get(TenantStatus.SUSPENDED.value, 0),
                "provisioning": tenant_counts.get(TenantStatus.PROVISIONING.value, 0),
                "failed": tenant_counts.get(TenantStatus.FAILED.value, 0),
                "archived": tenant_counts.get(TenantStatus.ARCHIVED.value, 0),
            },
            "users": {
                "total": total_users,
                "active": user_counts.get("active", 0),
                "pending_verification": user_counts.get("pending_verification", 0),
                "suspended": user_counts.get("suspended", 0),
            },
            "provisioning": {
                "total_jobs": sum(job_counts.values()),
                "completed": job_counts.get("completed", 0) + job_counts.get("active", 0),
                "failed": job_counts.get("failed", 0),
                "queued": job_counts.get("queued", 0),
            },
            "capacity": {
                "max_provisioned_tenants": settings.MAX_PROVISIONED_TENANTS,
                "used_slots": active_or_prov,
                "remaining_slots": max(0, settings.MAX_PROVISIONED_TENANTS - active_or_prov),
                "provisioning_enabled": settings.PROVISIONING_ENABLED,
            },
            "industries_count": len(list_industry_definitions()),
            "ai_usage": {"status": "not_configured", "message": "AI Engine begins in Phase 09."},
            "calling_usage": {"status": "not_configured", "message": "Sarvam Voice Engine begins in Phase 11."},
        }

    async def get_health(self) -> dict:
        settings = get_settings()
        db_ok = False
        try:
            await self._session.execute(text("SELECT 1"))
            db_ok = True
        except Exception:
            db_ok = False
        return {
            "master_database": "connected" if db_ok else "unavailable",
            "provisioning_enabled": settings.PROVISIONING_ENABLED,
            "tenant_engine_cache_max": settings.TENANT_ENGINE_CACHE_MAX,
            "cached_tenant_engines": len(tenant_connection_manager._cache),
            "email_delivery": "enabled" if settings.EMAIL_ENABLED else "not_configured",
        }

    async def get_usage(self) -> dict:
        db_sizes = (
            await self._session.execute(
                text(
                    "SELECT datname, pg_database_size(datname) AS size_bytes "
                    "FROM pg_database WHERE datname LIKE 'vkr36_%' ORDER BY datname"
                )
            )
        ).all()
        metrics = (
            (await self._session.execute(select(UsageMetric).order_by(UsageMetric.recorded_at.desc()).limit(50)))
            .scalars()
            .all()
        )
        return {
            "databases": [{"db_name": name, "size_bytes": int(size)} for name, size in db_sizes],
            "metrics": [
                {
                    "id": str(m.id),
                    "tenant_id": str(m.tenant_id),
                    "metric_key": m.metric_key,
                    "metric_value": float(m.metric_value),
                    "unit": m.unit,
                    "recorded_at": m.recorded_at.isoformat(),
                }
                for m in metrics
            ],
        }

    async def list_audit_logs(self, limit: int = 100) -> list[dict]:
        stmt = (
            select(PlatformAuditLog, User.email)
            .outerjoin(User, User.id == PlatformAuditLog.actor_user_id)
            .order_by(PlatformAuditLog.created_at.desc())
            .limit(min(limit, 200))
        )
        rows = (await self._session.execute(stmt)).all()
        return [
            {
                "id": str(log.id),
                "actor_user_id": str(log.actor_user_id) if log.actor_user_id else None,
                "actor_email": email,
                "tenant_id": str(log.tenant_id) if log.tenant_id else None,
                "action": log.action,
                "details": log.details or {},
                "created_at": log.created_at.isoformat(),
            }
            for log, email in rows
        ]

    async def list_tenants(self) -> list[dict]:
        stmt = (
            select(Tenant, Industry.code, TenantDatabase)
            .join(Industry, Industry.id == Tenant.industry_id)
            .outerjoin(TenantDatabase, TenantDatabase.tenant_id == Tenant.id)
            .order_by(Tenant.created_at.desc())
        )
        rows = (await self._session.execute(stmt)).all()
        mem_counts_rows = (
            await self._session.execute(
                select(TenantMembership.tenant_id, func.count(TenantMembership.id))
                .where(TenantMembership.is_active.is_(True))
                .group_by(TenantMembership.tenant_id)
            )
        ).all()
        mem_counts = {tid: cnt for tid, cnt in mem_counts_rows}
        versions = await self._schema_versions()

        return [
            {
                "id": str(t.id),
                "tenant_code": t.tenant_code,
                "business_name": t.business_name,
                "display_name": t.display_name or t.business_name,
                "industry_code": ind_code,
                "status": t.status,
                "provisioning_status": t.provisioning_status,
                "db_name": db.db_name if db else None,
                "db_active": db.is_active if db else False,
                "schema_version": versions.get(t.id),
                "active_members": mem_counts.get(t.id, 0),
                "created_at": t.created_at.isoformat(),
                "activated_at": t.activated_at.isoformat() if t.activated_at else None,
            }
            for t, ind_code, db in rows
        ]

    async def _schema_versions(self) -> dict[uuid.UUID, str | None]:
        """The version left by each tenant's latest finished database update. Tenants never updated are absent."""
        rows = await self._session.execute(
            select(TenantMigrationRun.tenant_id, TenantMigrationRun.applied_revision)
            .where(TenantMigrationRun.status == "completed")
            .order_by(TenantMigrationRun.started_at.asc())
        )
        return {tenant_id: revision for tenant_id, revision in rows.all()}

    async def get_tenant_detail(self, tenant_id: uuid.UUID) -> dict:
        row = (
            await self._session.execute(
                select(Tenant, Industry.code, TenantDatabase)
                .join(Industry, Industry.id == Tenant.industry_id)
                .outerjoin(TenantDatabase, TenantDatabase.tenant_id == Tenant.id)
                .where(Tenant.id == tenant_id)
            )
        ).first()
        if row is None:
            raise NotFoundError("Tenant not found.", code="TENANT_NOT_FOUND")
        tenant, ind_code, db_meta = row

        events = (
            (
                await self._session.execute(
                    select(TenantLifecycleEvent)
                    .where(TenantLifecycleEvent.tenant_id == tenant.id)
                    .order_by(TenantLifecycleEvent.created_at.desc())
                    .limit(20)
                )
            )
            .scalars()
            .all()
        )
        jobs = (
            (
                await self._session.execute(
                    select(ProvisioningJob)
                    .where(ProvisioningJob.tenant_id == tenant.id)
                    .order_by(ProvisioningJob.created_at.desc())
                )
            )
            .scalars()
            .all()
        )
        flags = (
            await self._session.execute(
                select(FeatureFlag, TenantFeatureFlag.enabled)
                .outerjoin(
                    TenantFeatureFlag,
                    (TenantFeatureFlag.flag_key == FeatureFlag.flag_key) & (TenantFeatureFlag.tenant_id == tenant.id),
                )
                .order_by(FeatureFlag.flag_key.asc())
            )
        ).all()

        return {
            "id": str(tenant.id),
            "tenant_code": tenant.tenant_code,
            "business_name": tenant.business_name,
            "display_name": tenant.display_name or tenant.business_name,
            "industry_code": ind_code,
            "status": tenant.status,
            "provisioning_status": tenant.provisioning_status,
            "suspension_reason": tenant.suspension_reason,
            "db_name": db_meta.db_name if db_meta else None,
            "db_active": db_meta.is_active if db_meta else False,
            "schema_version": (await self._schema_versions()).get(tenant.id),
            "created_at": tenant.created_at.isoformat(),
            "activated_at": tenant.activated_at.isoformat() if tenant.activated_at else None,
            "lifecycle_events": [
                {
                    "id": str(e.id),
                    "from_status": e.from_status,
                    "to_status": e.to_status,
                    "reason": e.reason,
                    "created_at": e.created_at.isoformat(),
                }
                for e in events
            ],
            "provisioning_jobs": [
                {
                    "id": str(j.id),
                    "state": j.state,
                    "current_stage": j.current_stage,
                    "progress_pct": j.progress_pct,
                    "attempts": j.attempts,
                    "last_error_code": j.error_code,
                    "last_error_message": j.last_error,
                    "created_at": j.created_at.isoformat(),
                }
                for j in jobs
            ],
            "feature_flags": [
                {
                    "key": ff.flag_key,
                    "name": ff.flag_key.replace("_", " ").title(),
                    "default_enabled": ff.enabled,
                    "tenant_override": override,
                    "effective_enabled": ff.enabled if override is None else override,
                }
                for ff, override in flags
            ],
        }

    async def suspend_tenant(self, tenant_id: uuid.UUID, actor_id: uuid.UUID, reason: str | None) -> Tenant:
        return await transition_tenant_status(
            self._session,
            tenant_id=tenant_id,
            target_status=TenantStatus.SUSPENDED,
            actor_user_id=actor_id,
            reason=reason,
        )

    async def reactivate_tenant(self, tenant_id: uuid.UUID, actor_id: uuid.UUID, reason: str | None) -> Tenant:
        return await transition_tenant_status(
            self._session,
            tenant_id=tenant_id,
            target_status=TenantStatus.ACTIVE,
            actor_user_id=actor_id,
            reason=reason,
        )

    async def archive_tenant(self, tenant_id: uuid.UUID, actor_id: uuid.UUID, reason: str | None) -> Tenant:
        return await transition_tenant_status(
            self._session,
            tenant_id=tenant_id,
            target_status=TenantStatus.ARCHIVED,
            actor_user_id=actor_id,
            reason=reason,
        )

    async def list_provisioning_jobs(self) -> list[dict]:
        rows = (
            await self._session.execute(
                select(ProvisioningJob, Tenant.tenant_code, Tenant.business_name)
                .join(Tenant, Tenant.id == ProvisioningJob.tenant_id)
                .order_by(ProvisioningJob.created_at.desc())
                .limit(100)
            )
        ).all()
        return [
            {
                "id": str(j.id),
                "tenant_id": str(j.tenant_id),
                "tenant_code": tcode,
                "business_name": bname,
                "state": j.state,
                "current_stage": j.current_stage,
                "progress_pct": j.progress_pct,
                "attempts": j.attempts,
                "last_error_code": j.error_code,
                "last_error_message": j.last_error,
                "created_at": j.created_at.isoformat(),
                "completed_at": j.updated_at.isoformat() if j.state in ("completed", "active") else None,
            }
            for j, tcode, bname in rows
        ]

    async def retry_provisioning_job(self, job_id: uuid.UUID, actor_id: uuid.UUID) -> ProvisioningJob:
        self._session.add(
            PlatformAuditLog(
                actor_user_id=actor_id,
                action="provisioning_job_retry_requested",
                details={"job_id": str(job_id)},
            )
        )
        await self._session.commit()
        return await TenantProvisioningService(self._session).retry_job(job_id)

    async def list_users(self) -> list[dict]:
        users = (await self._session.execute(select(User).order_by(User.created_at.desc()).limit(200))).scalars().all()
        return [
            {
                "id": str(u.id),
                "full_name": u.full_name,
                "email": u.email,
                "status": u.status,
                "email_verified": u.email_verified_at is not None,
                "preferred_language": u.preferred_language,
                "last_login_at": u.last_login_at.isoformat() if u.last_login_at else None,
                "created_at": u.created_at.isoformat(),
            }
            for u in users
        ]

    async def set_user_status(self, user_id: uuid.UUID, target_status: str, actor_id: uuid.UUID) -> User:
        user = (await self._session.execute(select(User).where(User.id == user_id))).scalar_one_or_none()
        if user is None:
            raise NotFoundError("User not found.", code="USER_NOT_FOUND")
        if user.id == actor_id and target_status == "suspended":
            raise ConflictError("Cannot suspend your own administrator account.", code="SELF_SUSPEND_DENIED")

        user.status = target_status
        if target_status == "suspended":
            sessions = (
                (
                    await self._session.execute(
                        select(AuthSession).where(AuthSession.user_id == user.id, AuthSession.revoked_at.is_(None))
                    )
                )
                .scalars()
                .all()
            )
            now = datetime.now(UTC)
            for s in sessions:
                s.revoked_at = now
                s.revocation_reason = "account_suspended_by_platform_admin"
        self._session.add(
            PlatformAuditLog(
                actor_user_id=actor_id,
                action=f"platform_user_{target_status}",
                details={"target_user_id": str(user.id)},
            )
        )
        await self._session.commit()
        return user

    async def list_migrations(self) -> dict:
        dbs = (
            await self._session.execute(
                select(TenantDatabase, Tenant.tenant_code, Tenant.business_name)
                .join(Tenant, Tenant.id == TenantDatabase.tenant_id)
                .order_by(Tenant.tenant_code.asc())
            )
        ).all()
        runs = (
            await self._session.execute(
                select(TenantMigrationRun, Tenant.tenant_code)
                .join(Tenant, Tenant.id == TenantMigrationRun.tenant_id)
                .order_by(TenantMigrationRun.started_at.desc())
                .limit(50)
            )
        ).all()
        versions = await self._schema_versions()
        return {
            "databases": [
                {
                    "tenant_id": str(db.tenant_id),
                    "tenant_code": tcode,
                    "business_name": bname,
                    "db_name": db.db_name,
                    "schema_version": versions.get(db.tenant_id),
                    "is_active": db.is_active,
                }
                for db, tcode, bname in dbs
            ],
            "runs": [
                {
                    "id": str(r.id),
                    "tenant_id": str(r.tenant_id),
                    "tenant_code": tcode,
                    "from_revision": r.target_revision,
                    "to_revision": r.applied_revision or r.target_revision,
                    "status": r.status,
                    "error_message": r.error_message,
                    "started_at": r.started_at.isoformat(),
                    "completed_at": r.completed_at.isoformat() if r.completed_at else None,
                }
                for r, tcode in runs
            ],
        }

    async def upgrade_tenant_migration(
        self, tenant_id: uuid.UUID, actor_id: uuid.UUID, target_revision: str = "head"
    ) -> TenantMigrationRun:
        row = (
            await self._session.execute(
                select(Tenant, TenantDatabase)
                .join(TenantDatabase, TenantDatabase.tenant_id == Tenant.id)
                .where(Tenant.id == tenant_id)
            )
        ).first()
        if row is None:
            raise NotFoundError("Tenant database not found.", code="TENANT_NOT_FOUND")
        tenant, db_meta = row
        return await upgrade_tenant_and_record(
            self._session,
            tenant=tenant,
            db_meta=db_meta,
            actor_user_id=actor_id,
            target_revision=target_revision,
        )

    async def list_feature_flags(self) -> list[dict]:
        flags = (await self._session.execute(select(FeatureFlag).order_by(FeatureFlag.flag_key.asc()))).scalars().all()
        return [
            {
                "id": str(f.id),
                "key": f.flag_key,
                "name": f.flag_key.replace("_", " ").title(),
                "description": f.description,
                "default_enabled": f.enabled,
            }
            for f in flags
        ]

    async def update_global_flag(self, flag_key: str, enabled: bool, actor_id: uuid.UUID) -> FeatureFlag:
        flag = (
            await self._session.execute(select(FeatureFlag).where(FeatureFlag.flag_key == flag_key))
        ).scalar_one_or_none()
        if flag is None:
            raise NotFoundError("Feature flag not found.", code="FLAG_NOT_FOUND")
        flag.enabled = enabled
        self._session.add(
            PlatformAuditLog(
                actor_user_id=actor_id,
                action="feature_flag_updated",
                details={"flag_key": flag_key, "default_enabled": enabled},
            )
        )
        await self._session.commit()
        return flag

    async def set_tenant_flag(self, tenant_id: uuid.UUID, flag_key: str, enabled: bool, actor_id: uuid.UUID) -> dict:
        tenant = (await self._session.execute(select(Tenant).where(Tenant.id == tenant_id))).scalar_one_or_none()
        if tenant is None:
            raise NotFoundError("Tenant not found.", code="TENANT_NOT_FOUND")
        flag = (
            await self._session.execute(select(FeatureFlag).where(FeatureFlag.flag_key == flag_key))
        ).scalar_one_or_none()
        if flag is None:
            raise NotFoundError("Feature flag not found.", code="FLAG_NOT_FOUND")

        override = (
            await self._session.execute(
                select(TenantFeatureFlag).where(
                    TenantFeatureFlag.tenant_id == tenant.id,
                    TenantFeatureFlag.flag_key == flag.flag_key,
                )
            )
        ).scalar_one_or_none()
        if override is None:
            override = TenantFeatureFlag(tenant_id=tenant.id, flag_key=flag.flag_key, enabled=enabled)
            self._session.add(override)
        else:
            override.enabled = enabled

        self._session.add(
            PlatformAuditLog(
                actor_user_id=actor_id,
                tenant_id=tenant.id,
                action="tenant_feature_flag_updated",
                details={"flag_key": flag_key, "enabled": enabled},
            )
        )
        await self._session.commit()
        return {"tenant_id": str(tenant.id), "flag_key": flag_key, "enabled": enabled}
