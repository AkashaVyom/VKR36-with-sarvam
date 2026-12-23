"""Recoverable internal tenant database provisioning service (Phase 02 + Phase 04 durable state machine)."""

import logging
import os
import secrets
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import asyncpg
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.authorization.permissions import ROLE_PERMISSION_MAP, TENANT_PERMISSIONS
from app.core.config import get_settings
from app.core.constants import IndustryCode, PlatformRoleCode, ProvisioningState, TenantStatus
from app.core.exceptions import ConflictError, NotFoundError, ValidationFailure
from app.core.security import build_tenant_db_name, validate_safe_db_identifier
from app.database.tenant_secrets import load_tenant_secret, save_tenant_secret
from app.industries.registry import get_industry_definition
from app.models.master.models import (
    Industry,
    OnboardingDraft,
    Plan,
    PlatformAuditLog,
    PlatformRole,
    ProvisioningJob,
    ProvisioningJobEvent,
    Subscription,
    Tenant,
    TenantDatabase,
    TenantLifecycleEvent,
    TenantMembership,
)
from app.models.tenant.models import (
    AuditLog as TenantAuditLog,
)
from app.models.tenant.models import (
    Branch,
    BusinessProfile,
    TenantSetting,
    Warehouse,
)
from app.models.tenant.models import (
    Permission as TenantPermission,
)
from app.models.tenant.models import (
    Role as TenantRole,
)
from app.models.tenant.models import (
    RolePermission as TenantRolePermission,
)
from app.models.tenant.models import (
    UserRole as TenantUserRole,
)
from app.tenancy.migration_manager import build_privileged_tenant_dsn, run_tenant_alembic_upgrade

logger = logging.getLogger("vkr36.provisioning")

VALID_TRANSITIONS: dict[ProvisioningState, set[ProvisioningState]] = {
    ProvisioningState.PENDING: {ProvisioningState.PROVISIONING, ProvisioningState.FAILED},
    ProvisioningState.PROVISIONING: {ProvisioningState.MIGRATING, ProvisioningState.FAILED},
    ProvisioningState.MIGRATING: {ProvisioningState.INITIALIZING, ProvisioningState.FAILED},
    ProvisioningState.INITIALIZING: {ProvisioningState.ACTIVE, ProvisioningState.FAILED},
    ProvisioningState.FAILED: {ProvisioningState.PENDING, ProvisioningState.PROVISIONING},
    ProvisioningState.ACTIVE: set(),
}


def validate_state_transition(current: ProvisioningState, target: ProvisioningState) -> None:
    allowed = VALID_TRANSITIONS.get(current, set())
    if target not in allowed:
        raise ValidationFailure(
            f"Invalid provisioning state transition: {current} -> {target}",
            code="INVALID_PROVISIONING_TRANSITION",
        )


@dataclass(frozen=True)
class ProvisioningResult:
    tenant_code: str
    db_name: str
    db_username: str
    state: str


class TenantProvisioningService:
    """
    Internal tenant provisioning state machine.
    Uses privileged PROVISIONING_DATABASE_URL with autocommit for CREATE DATABASE / ROLE,
    separate from master registry transactions.
    """

    def __init__(self, master_session: AsyncSession) -> None:
        self._session = master_session

    async def register_job(
        self,
        *,
        tenant_code: str,
        business_name: str,
        industry_code: IndustryCode,
        idempotency_key: str,
    ) -> ProvisioningJob:
        normalized_code = tenant_code.strip().lower()
        db_name = build_tenant_db_name(normalized_code)
        db_user = validate_safe_db_identifier(f"vkr36_u_{normalized_code}")

        existing_job = (
            await self._session.execute(
                select(ProvisioningJob).where(ProvisioningJob.idempotency_key == idempotency_key)
            )
        ).scalar_one_or_none()
        if existing_job is not None:
            return existing_job

        existing_tenant = (
            await self._session.execute(select(Tenant).where(Tenant.tenant_code == normalized_code))
        ).scalar_one_or_none()
        if existing_tenant is not None:
            raise ConflictError(
                f"Tenant '{normalized_code}' is already registered.",
                code="DUPLICATE_TENANT",
            )

        industry = (
            await self._session.execute(select(Industry).where(Industry.code == industry_code.value))
        ).scalar_one_or_none()
        if industry is None:
            raise NotFoundError(f"Industry '{industry_code.value}' is not seeded.", code="INDUSTRY_NOT_FOUND")

        settings = get_settings()
        tenant = Tenant(
            tenant_code=normalized_code,
            business_name=business_name.strip(),
            industry_id=industry.id,
            status="pending",
        )
        self._session.add(tenant)
        await self._session.flush()

        db_meta = TenantDatabase(
            tenant_id=tenant.id,
            db_name=db_name,
            db_host=settings.TENANT_DATABASE_HOST,
            port=settings.TENANT_DATABASE_PORT,
            db_username=db_user,
            credential_ref=f"VKR36_TENANT_PWD_{normalized_code.upper()}",
            is_active=False,
        )
        job = ProvisioningJob(
            tenant_id=tenant.id,
            idempotency_key=idempotency_key,
            state=ProvisioningState.PENDING.value,
            attempts=0,
        )
        self._session.add_all([db_meta, job])
        await self._session.commit()
        return job

    async def provision_postgres_database(self, db_name: str, db_user: str, db_password: str | None = None) -> str:
        """Create restricted PostgreSQL role + isolated database using asyncpg."""
        safe_db = validate_safe_db_identifier(db_name)
        safe_user = validate_safe_db_identifier(db_user)
        pwd = db_password or secrets.token_urlsafe(24)
        settings = get_settings()
        dsn = (
            settings.PROVISIONING_DATABASE_URL.replace("postgresql+asyncpg://", "postgresql://")
            .replace("postgresql+psycopg://", "postgresql://")
            .replace("sslmode=require", "ssl=require")
            .replace("-pooler.", ".")
        )

        def _quote_ident(ident: str) -> str:
            return '"' + ident.replace('"', '""') + '"'

        def _quote_lit(val: str) -> str:
            return "'" + val.replace("'", "''") + "'"

        conn = await asyncpg.connect(dsn)
        try:
            role_exists = await conn.fetchval("SELECT 1 FROM pg_roles WHERE rolname = $1", safe_user)
            if role_exists is None:
                await conn.execute(f"CREATE ROLE {_quote_ident(safe_user)} WITH LOGIN PASSWORD {_quote_lit(pwd)}")
                current_user = await conn.fetchval("SELECT current_user")
                if current_user and current_user != safe_user:
                    await conn.execute(f"GRANT {_quote_ident(safe_user)} TO {_quote_ident(current_user)}")
            else:
                await conn.execute(f"ALTER ROLE {_quote_ident(safe_user)} WITH PASSWORD {_quote_lit(pwd)}")

            db_exists = await conn.fetchval("SELECT 1 FROM pg_database WHERE datname = $1", safe_db)
            if db_exists is None:
                await conn.execute(f"CREATE DATABASE {_quote_ident(safe_db)} OWNER {_quote_ident(safe_user)}")
            await conn.execute(f"REVOKE ALL ON DATABASE {_quote_ident(safe_db)} FROM PUBLIC")
            await conn.execute(
                f"GRANT CONNECT, TEMPORARY ON DATABASE {_quote_ident(safe_db)} TO {_quote_ident(safe_user)}"
            )
        finally:
            await conn.close()

        logger.info("Provisioned isolated PostgreSQL database %s for role %s", safe_db, safe_user)
        return pwd

    async def _record_stage(
        self,
        job: ProvisioningJob,
        tenant: Tenant,
        *,
        state: ProvisioningState,
        stage: str,
        progress_pct: int,
        message: str,
        event_status: str = "completed",
    ) -> None:
        job.state = state.value
        job.current_stage = stage
        job.progress_pct = progress_pct
        tenant.provisioning_status = state.value
        self._session.add(
            ProvisioningJobEvent(
                job_id=job.id,
                stage=stage,
                status=event_status,
                message=message,
            )
        )
        await self._session.commit()

    async def execute_job(self, job_id: uuid.UUID) -> ProvisioningJob:
        """
        Execute a queued or retry_pending provisioning job through all durable stages:
        validating -> provisioning -> migrating -> initializing -> verifying -> completed.
        """
        job = (
            await self._session.execute(select(ProvisioningJob).where(ProvisioningJob.id == job_id))
        ).scalar_one_or_none()
        if job is None:
            raise NotFoundError("Provisioning job not found.", code="JOB_NOT_FOUND")
        if job.state in (
            ProvisioningState.COMPLETED.value,
            ProvisioningState.ACTIVE.value,
            ProvisioningState.CANCELLED.value,
        ):
            return job

        tenant = (await self._session.execute(select(Tenant).where(Tenant.id == job.tenant_id))).scalar_one_or_none()
        db_meta = (
            await self._session.execute(select(TenantDatabase).where(TenantDatabase.tenant_id == job.tenant_id))
        ).scalar_one_or_none()
        if tenant is None or db_meta is None:
            raise NotFoundError("Tenant registry metadata missing for job.", code="TENANT_NOT_FOUND")

        industry = (await self._session.execute(select(Industry).where(Industry.id == tenant.industry_id))).scalar_one()
        draft = (
            (
                await self._session.execute(select(OnboardingDraft).where(OnboardingDraft.id == job.draft_id))
            ).scalar_one_or_none()
            if job.draft_id
            else None
        )

        now = datetime.now(UTC)
        job.attempts += 1
        job.locked_at = now
        job.locked_by = "vkr36-inprocess-worker"
        job.lease_expires_at = now + timedelta(minutes=5)
        job.error_code = None
        job.last_error = None
        await self._session.commit()

        settings = get_settings()
        try:
            # 1. Validating capacity & industry
            await self._record_stage(
                job,
                tenant,
                state=ProvisioningState.VALIDATING,
                stage="validating",
                progress_pct=15,
                message="Validating platform capacity and industry configuration.",
            )
            if not settings.PROVISIONING_ENABLED:
                raise ValidationFailure("Tenant provisioning is currently disabled.", code="PROVISIONING_DISABLED")
            active_count = (
                await self._session.execute(
                    select(func.count(Tenant.id)).where(
                        Tenant.status.in_([TenantStatus.ACTIVE.value, TenantStatus.PROVISIONING.value]),
                        Tenant.id != tenant.id,
                    )
                )
            ).scalar_one()
            if active_count >= settings.MAX_PROVISIONED_TENANTS:
                raise ValidationFailure(
                    "Platform provisioning capacity limit reached on current tier.",
                    code="CAPACITY_EXHAUSTED",
                )
            industry_def = get_industry_definition(industry.code)

            # 2. Provision isolated PostgreSQL role & database
            await self._record_stage(
                job,
                tenant,
                state=ProvisioningState.PROVISIONING,
                stage="provisioning",
                progress_pct=35,
                message=f"Provisioning dedicated database {db_meta.db_name} and restricted role.",
            )
            existing_pwd = await load_tenant_secret(self._session, db_meta.credential_ref)
            pwd = await self.provision_postgres_database(db_meta.db_name, db_meta.db_username, existing_pwd)
            os.environ[db_meta.credential_ref] = pwd
            await save_tenant_secret(self._session, db_meta.credential_ref, pwd)

            # 3. Apply tenant Alembic migrations
            await self._record_stage(
                job,
                tenant,
                state=ProvisioningState.MIGRATING,
                stage="migrating",
                progress_pct=55,
                message="Applying tenant database schema migrations.",
            )
            rev, _ = await run_tenant_alembic_upgrade(db_meta.db_name, "head")
            db_meta.schema_version = rev

            # 4. Initialize tenant database records
            await self._record_stage(
                job,
                tenant,
                state=ProvisioningState.INITIALIZING,
                stage="initializing",
                progress_pct=75,
                message="Initializing business profile, branch, warehouse, and RBAC roles.",
            )
            await self._initialize_tenant_db(
                tenant=tenant,
                db_meta=db_meta,
                industry_code=industry.code,
                industry_def=industry_def,
                draft=draft,
            )

            # 5. Verify connectivity & role isolation
            await self._record_stage(
                job,
                tenant,
                state=ProvisioningState.VERIFYING,
                stage="verifying",
                progress_pct=90,
                message="Verifying restricted database connectivity and tenant isolation.",
            )
            await self._verify_tenant_db(db_meta=db_meta, password=pwd)

            # 6. Activate tenant, assign owner membership, attach non-billing plan
            done_at = datetime.now(UTC)
            db_meta.is_active = True
            tenant.status = TenantStatus.ACTIVE.value
            tenant.provisioning_status = ProvisioningState.COMPLETED.value
            tenant.activated_at = done_at
            job.state = ProvisioningState.COMPLETED.value
            job.current_stage = "completed"
            job.progress_pct = 100
            job.locked_by = None
            job.locked_at = None
            job.lease_expires_at = None

            if tenant.owner_user_id is not None:
                existing_mem = (
                    await self._session.execute(
                        select(TenantMembership).where(
                            TenantMembership.tenant_id == tenant.id,
                            TenantMembership.user_id == tenant.owner_user_id,
                        )
                    )
                ).scalar_one_or_none()
                if existing_mem is None:
                    owner_p_role = (
                        await self._session.execute(
                            select(PlatformRole).where(PlatformRole.code == PlatformRoleCode.BUSINESS_OWNER.value)
                        )
                    ).scalar_one()
                    self._session.add(
                        TenantMembership(
                            user_id=tenant.owner_user_id,
                            tenant_id=tenant.id,
                            platform_role_id=owner_p_role.id,
                            is_active=True,
                        )
                    )

            pilot_plan = (
                await self._session.execute(select(Plan).where(Plan.code == "pilot_dev"))
            ).scalar_one_or_none()
            if pilot_plan is not None:
                existing_sub = (
                    await self._session.execute(select(Subscription).where(Subscription.tenant_id == tenant.id))
                ).scalar_one_or_none()
                if existing_sub is None:
                    self._session.add(
                        Subscription(
                            tenant_id=tenant.id,
                            plan_id=pilot_plan.id,
                            status="active",
                        )
                    )

            if draft is not None:
                draft.status = "completed"
                draft.current_stage = 6

            self._session.add_all(
                [
                    ProvisioningJobEvent(
                        job_id=job.id,
                        stage="completed",
                        status="completed",
                        message="Tenant workspace provisioned and activated.",
                    ),
                    TenantLifecycleEvent(
                        tenant_id=tenant.id,
                        from_status=TenantStatus.PROVISIONING.value,
                        to_status=TenantStatus.ACTIVE.value,
                        reason="Automated onboarding provisioning completed",
                        actor_user_id=tenant.owner_user_id,
                    ),
                    PlatformAuditLog(
                        actor_user_id=tenant.owner_user_id,
                        tenant_id=tenant.id,
                        action="tenant_provisioned",
                        details={"tenant_code": tenant.tenant_code, "industry": industry.code},
                    ),
                ]
            )
            await self._session.commit()
            return job

        except Exception as exc:
            err_code = getattr(exc, "code", None) or "PROVISIONING_ERROR"
            err_msg = str(exc)[:300]
            job.state = ProvisioningState.FAILED.value
            job.error_code = err_code
            job.last_error = err_msg
            job.locked_by = None
            job.locked_at = None
            job.lease_expires_at = None
            tenant.status = TenantStatus.FAILED.value
            tenant.provisioning_status = ProvisioningState.FAILED.value
            self._session.add_all(
                [
                    ProvisioningJobEvent(
                        job_id=job.id,
                        stage=job.current_stage,
                        status="failed",
                        message=err_msg,
                    ),
                    PlatformAuditLog(
                        actor_user_id=tenant.owner_user_id,
                        tenant_id=tenant.id,
                        action="tenant_provisioning_failed",
                        details={"error_code": err_code, "stage": job.current_stage},
                    ),
                ]
            )
            await self._session.commit()
            logger.warning("Provisioning job %s failed at %s: %s", job.id, job.current_stage, err_code)
            return job

    async def retry_job(self, job_id: uuid.UUID) -> ProvisioningJob:
        """Reset a failed job to retry_pending and execute it."""
        job = (
            await self._session.execute(select(ProvisioningJob).where(ProvisioningJob.id == job_id))
        ).scalar_one_or_none()
        if job is None:
            raise NotFoundError("Provisioning job not found.", code="JOB_NOT_FOUND")
        if job.state not in (
            ProvisioningState.FAILED.value,
            ProvisioningState.RETRY_PENDING.value,
            ProvisioningState.QUEUED.value,
        ):
            raise ValidationFailure(f"Cannot retry job in state '{job.state}'.", code="INVALID_JOB_RETRY")
        job.state = ProvisioningState.RETRY_PENDING.value
        await self._session.commit()
        return await self.execute_job(job_id)

    async def _initialize_tenant_db(
        self,
        *,
        tenant: Tenant,
        db_meta: TenantDatabase,
        industry_code: str,
        industry_def: dict,
        draft: OnboardingDraft | None,
    ) -> None:
        dsn = build_privileged_tenant_dsn(db_meta.db_name)
        engine = create_async_engine(dsn, poolclass=NullPool, connect_args={"statement_cache_size": 0})
        factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
        b_info = (draft.business_info or {}) if draft else {}
        b_cfg = (draft.business_config or {}) if draft else {}
        try:
            async with factory() as t_sess:
                existing_prof = (
                    await t_sess.execute(
                        select(BusinessProfile).where(BusinessProfile.tenant_code == tenant.tenant_code)
                    )
                ).scalar_one_or_none()
                if existing_prof is None:
                    t_sess.add(
                        BusinessProfile(
                            tenant_code=tenant.tenant_code,
                            legal_name=b_info.get("legal_name") or tenant.business_name,
                            display_name=b_info.get("display_name") or tenant.display_name or tenant.business_name,
                            business_type=b_info.get("business_type"),
                            industry_code=industry_code,
                            business_email=b_info.get("business_email"),
                            business_phone=b_info.get("business_phone"),
                            gstin=b_info.get("gstin"),
                            address_line=b_info.get("address_line"),
                            state=b_info.get("state"),
                            district=b_info.get("district"),
                            city=b_info.get("city"),
                            postal_code=b_info.get("postal_code"),
                            financial_year_start_month=int(b_cfg.get("financial_year_start_month", 4)),
                            currency=b_cfg.get("currency", "INR"),
                            timezone=b_cfg.get("timezone", "Asia/Kolkata"),
                            invoice_prefix=b_cfg.get("invoice_prefix", "INV"),
                            payment_terms_days=int(b_cfg.get("payment_terms_days", 15)),
                            default_language=b_cfg.get("preferred_language", "en"),
                            config_version=industry_def.get("config_version", "2026.04.1"),
                        )
                    )

                branch = (await t_sess.execute(select(Branch).where(Branch.code == "MAIN"))).scalar_one_or_none()
                if branch is None:
                    branch = Branch(
                        code="MAIN",
                        name=b_cfg.get("primary_branch_name") or "Main Branch",
                        city=b_info.get("city"),
                    )
                    t_sess.add(branch)
                    await t_sess.flush()

                wh = (await t_sess.execute(select(Warehouse).where(Warehouse.code == "MAIN-WH"))).scalar_one_or_none()
                if wh is None:
                    t_sess.add(
                        Warehouse(
                            branch_id=branch.id,
                            code="MAIN-WH",
                            name=b_cfg.get("primary_warehouse_name") or "Main Warehouse",
                        )
                    )

                # Seed tenant roles & permissions in batched queries (fast over remote PostgreSQL)
                existing_perms = (await t_sess.execute(select(TenantPermission))).scalars().all()
                perm_map: dict[str, TenantPermission] = {p.code: p for p in existing_perms}
                new_perms = [
                    TenantPermission(code=p_code, description=p_code)
                    for p_code in TENANT_PERMISSIONS
                    if p_code not in perm_map
                ]
                if new_perms:
                    t_sess.add_all(new_perms)
                    await t_sess.flush()
                    for p_obj in new_perms:
                        perm_map[p_obj.code] = p_obj

                tenant_role_codes = (
                    PlatformRoleCode.BUSINESS_OWNER.value,
                    PlatformRoleCode.BUSINESS_ADMIN.value,
                    PlatformRoleCode.MANAGER.value,
                    PlatformRoleCode.ACCOUNTANT.value,
                    PlatformRoleCode.EMPLOYEE.value,
                    PlatformRoleCode.CUSTOMER.value,
                )
                existing_roles = (await t_sess.execute(select(TenantRole))).scalars().all()
                role_map: dict[str, TenantRole] = {r.code: r for r in existing_roles}
                new_roles = [
                    TenantRole(code=r_code, name=r_code.replace("_", " ").title())
                    for r_code in tenant_role_codes
                    if r_code not in role_map
                ]
                if new_roles:
                    t_sess.add_all(new_roles)
                    await t_sess.flush()
                    for r_obj in new_roles:
                        role_map[r_obj.code] = r_obj

                existing_rp = {
                    (rp.role_id, rp.permission_id)
                    for rp in (await t_sess.execute(select(TenantRolePermission))).scalars().all()
                }
                new_rps: list[TenantRolePermission] = []
                for r_code in tenant_role_codes:
                    r_obj = role_map[r_code]
                    for p_code in ROLE_PERMISSION_MAP.get(r_code, frozenset()):
                        p_obj = perm_map.get(p_code)
                        if p_obj is not None and (r_obj.id, p_obj.id) not in existing_rp:
                            new_rps.append(TenantRolePermission(role_id=r_obj.id, permission_id=p_obj.id))
                            existing_rp.add((r_obj.id, p_obj.id))
                if new_rps:
                    t_sess.add_all(new_rps)

                if tenant.owner_user_id is not None:
                    owner_role = role_map[PlatformRoleCode.BUSINESS_OWNER.value]
                    existing_ur = (
                        await t_sess.execute(
                            select(TenantUserRole).where(
                                TenantUserRole.central_user_id == tenant.owner_user_id,
                                TenantUserRole.role_id == owner_role.id,
                            )
                        )
                    ).scalar_one_or_none()
                    if existing_ur is None:
                        t_sess.add(TenantUserRole(central_user_id=tenant.owner_user_id, role_id=owner_role.id))

                for skey, sval in (
                    ("industry_config", industry_def),
                    ("business_config", b_cfg),
                ):
                    existing_s = (
                        await t_sess.execute(select(TenantSetting).where(TenantSetting.setting_key == skey))
                    ).scalar_one_or_none()
                    if existing_s is None:
                        t_sess.add(TenantSetting(setting_key=skey, setting_value=sval))

                t_sess.add(
                    TenantAuditLog(
                        actor_user_id=tenant.owner_user_id,
                        action="tenant_initialized",
                        entity_type="business_profile",
                        entity_id=tenant.tenant_code,
                        payload={"industry_code": industry_code},
                    )
                )
                await t_sess.commit()
        finally:
            await engine.dispose()

    async def _verify_tenant_db(self, *, db_meta: TenantDatabase, password: str) -> None:
        dsn = build_privileged_tenant_dsn(db_meta.db_name).replace("postgresql+asyncpg://", "postgresql://")
        conn_priv = await asyncpg.connect(dsn, timeout=15)
        try:
            safe_u = '"' + db_meta.db_username.replace('"', '""') + '"'
            await conn_priv.execute(f"GRANT USAGE ON SCHEMA public TO {safe_u}")
            await conn_priv.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO {safe_u}")
            await conn_priv.execute(f"GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO {safe_u}")
        finally:
            await conn_priv.close()

        host = db_meta.db_host.replace("-pooler.", ".")
        ssl_q = "?ssl=require" if host not in ("127.0.0.1", "localhost") else ""
        restricted_dsn = f"postgresql://{db_meta.db_username}:{password}@{host}:{db_meta.port}/{db_meta.db_name}{ssl_q}"
        conn = await asyncpg.connect(restricted_dsn, timeout=15)
        try:
            count = await conn.fetchval("SELECT count(*) FROM business_profile")
            if count is None or count < 1:
                raise ValidationFailure("Tenant business profile initialization check failed.", code="VERIFY_FAILED")
        finally:
            await conn.close()
