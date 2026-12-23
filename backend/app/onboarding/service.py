"""Persistent 6-stage onboarding draft service with capacity & concurrency controls."""

import secrets
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.audit import record_auth_event
from app.core.config import get_settings
from app.core.constants import IndustryCode, ProvisioningState, TenantStatus
from app.core.exceptions import (
    ConflictError,
    InfrastructureUnavailableError,
    NotFoundError,
    ValidationFailure,
)
from app.core.security import build_tenant_db_name, validate_safe_db_identifier
from app.industries.registry import get_industry_definition
from app.models.master.models import (
    Industry,
    OnboardingDraft,
    PlatformAuditLog,
    ProvisioningJob,
    ProvisioningJobEvent,
    Tenant,
    TenantDatabase,
    User,
)
from app.onboarding.schemas import BusinessConfigPayload, BusinessInfoPayload


class OnboardingService:
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create_draft(
        self,
        *,
        owner: User,
        business_info: dict,
        industry_code: str | None,
        business_config: dict,
    ) -> OnboardingDraft:
        settings = get_settings()
        if industry_code:
            get_industry_definition(industry_code)
        draft = OnboardingDraft(
            owner_user_id=owner.id,
            current_stage=1,
            status="in_progress",
            version=1,
            business_info=business_info,
            industry_code=industry_code,
            business_config=business_config,
            expires_at=datetime.now(UTC) + timedelta(days=settings.ONBOARDING_DRAFT_EXPIRE_DAYS),
        )
        self._session.add(draft)
        await self._session.commit()
        await self._session.refresh(draft)
        return draft

    async def list_own_drafts(self, *, owner_id: uuid.UUID) -> list[OnboardingDraft]:
        stmt = (
            select(OnboardingDraft)
            .where(OnboardingDraft.owner_user_id == owner_id)
            .order_by(OnboardingDraft.updated_at.desc())
        )
        return list((await self._session.execute(stmt)).scalars().all())

    async def get_own_draft(self, *, owner_id: uuid.UUID, draft_id: uuid.UUID) -> OnboardingDraft:
        draft = (
            await self._session.execute(
                select(OnboardingDraft).where(OnboardingDraft.id == draft_id, OnboardingDraft.owner_user_id == owner_id)
            )
        ).scalar_one_or_none()
        if draft is None:
            raise NotFoundError("Onboarding draft not found", code="DRAFT_NOT_FOUND")
        return draft

    async def update_draft(
        self,
        *,
        owner_id: uuid.UUID,
        draft_id: uuid.UUID,
        expected_version: int,
        current_stage: int,
        business_info: dict | None,
        industry_code: str | None,
        business_config: dict | None,
    ) -> OnboardingDraft:
        draft = await self.get_own_draft(owner_id=owner_id, draft_id=draft_id)
        if draft.status not in ("in_progress", "failed"):
            raise ConflictError("Draft cannot be modified once provisioning has started.", code="DRAFT_LOCKED")
        if draft.version != expected_version:
            raise ConflictError("Draft was modified concurrently; refresh and retry.", code="VERSION_CONFLICT")
        if industry_code is not None:
            get_industry_definition(industry_code)
            draft.industry_code = industry_code.strip().upper()
        if business_info is not None:
            draft.business_info = business_info
        if business_config is not None:
            draft.business_config = business_config
        draft.current_stage = current_stage
        draft.version += 1
        await self._session.commit()
        await self._session.refresh(draft)
        return draft

    def validate_draft_completeness(
        self, draft: OnboardingDraft
    ) -> tuple[BusinessInfoPayload, str, BusinessConfigPayload]:
        try:
            b_info = BusinessInfoPayload.model_validate(draft.business_info or {})
        except Exception as exc:
            raise ValidationFailure(f"Invalid business information: {exc}", code="INVALID_BUSINESS_INFO") from exc

        if not draft.industry_code:
            raise ValidationFailure("Industry selection (AGRO, AQUA, or RETAIL) is required.", code="INDUSTRY_REQUIRED")
        get_industry_definition(draft.industry_code)

        try:
            b_cfg = BusinessConfigPayload.model_validate(draft.business_config or {})
        except Exception as exc:
            raise ValidationFailure(f"Invalid business configuration: {exc}", code="INVALID_BUSINESS_CONFIG") from exc

        return b_info, draft.industry_code, b_cfg

    async def submit_draft(
        self,
        *,
        owner: User,
        draft_id: uuid.UUID,
        idempotency_key: str | None = None,
    ) -> tuple[OnboardingDraft, ProvisioningJob]:
        draft = (
            await self._session.execute(
                select(OnboardingDraft)
                .where(OnboardingDraft.id == draft_id, OnboardingDraft.owner_user_id == owner.id)
                .with_for_update()
            )
        ).scalar_one_or_none()
        if draft is None:
            draft = await self.get_own_draft(owner_id=owner.id, draft_id=draft_id)
        if draft.provisioning_job_id is not None and draft.status in ("submitted", "provisioning", "completed"):
            existing_job = (
                await self._session.execute(
                    select(ProvisioningJob).where(ProvisioningJob.id == draft.provisioning_job_id)
                )
            ).scalar_one()
            return draft, existing_job

        b_info, industry_code, _b_cfg = self.validate_draft_completeness(draft)

        settings = get_settings()
        if not settings.PROVISIONING_ENABLED:
            raise InfrastructureUnavailableError("Provisioning is temporarily disabled by platform administrator.")

        active_count = (
            await self._session.execute(
                select(func.count(Tenant.id)).where(
                    Tenant.status.in_(["pending", "provisioning", "active", "suspended"])
                )
            )
        ).scalar_one()
        if active_count >= settings.MAX_PROVISIONED_TENANTS:
            raise InfrastructureUnavailableError(
                "Platform database provisioning capacity reached. Your onboarding draft has been preserved."
            )

        industry = (
            await self._session.execute(select(Industry).where(Industry.code == IndustryCode(industry_code).value))
        ).scalar_one()

        # Generate immutable tenant code independent of business name
        tenant_code = f"t_{secrets.token_hex(4)}"
        db_name = build_tenant_db_name(tenant_code)
        db_user = validate_safe_db_identifier(f"vkr36_u_{tenant_code}")

        tenant = Tenant(
            tenant_code=tenant_code,
            business_name=b_info.legal_name,
            display_name=b_info.display_name or b_info.legal_name,
            industry_id=industry.id,
            owner_user_id=owner.id,
            status=TenantStatus.PROVISIONING.value,
            provisioning_status=ProvisioningState.QUEUED.value,
        )
        self._session.add(tenant)
        await self._session.flush()

        self._session.add(
            TenantDatabase(
                tenant_id=tenant.id,
                db_name=db_name,
                db_host=settings.TENANT_DATABASE_HOST,
                port=settings.TENANT_DATABASE_PORT,
                db_username=db_user,
                credential_ref=f"VKR36_TENANT_PWD_{tenant_code.upper()}",
                is_active=False,
            )
        )

        idem = idempotency_key or f"onboard-{draft.id}"
        job = ProvisioningJob(
            tenant_id=tenant.id,
            draft_id=draft.id,
            idempotency_key=idem,
            state=ProvisioningState.QUEUED.value,
            current_stage="queued",
            progress_pct=5,
            attempts=0,
        )
        self._session.add(job)
        await self._session.flush()

        self._session.add(
            ProvisioningJobEvent(
                job_id=job.id,
                stage="queued",
                status="completed",
                message="Onboarding draft validated and provisioning job queued.",
            )
        )
        draft.status = "submitted"
        draft.current_stage = 5
        draft.tenant_id = tenant.id
        draft.provisioning_job_id = job.id

        self._session.add(
            PlatformAuditLog(
                actor_user_id=owner.id,
                tenant_id=tenant.id,
                action="onboarding_draft_submitted",
                details={"draft_id": str(draft.id), "industry": industry_code},
            )
        )
        await record_auth_event(
            self._session,
            event_type="tenant_creation_requested",
            outcome="success",
            user_id=owner.id,
            tenant_id=tenant.id,
        )
        await self._session.commit()
        return draft, job
