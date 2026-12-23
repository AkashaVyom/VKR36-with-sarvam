"""Six-stage business onboarding API router (/api/v1/onboarding)."""

import uuid

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import AuthenticatedPrincipal, get_current_principal
from app.database.session import get_master_session
from app.models.master.models import OnboardingDraft, ProvisioningJob, ProvisioningJobEvent, Tenant
from app.onboarding.schemas import CreateDraftRequest, OnboardingDraftOut, UpdateDraftRequest
from app.onboarding.service import OnboardingService
from app.services.provisioning import TenantProvisioningService

router = APIRouter(prefix="/onboarding", tags=["Business Onboarding"])


def _req_id(request: Request) -> str:
    return getattr(request.state, "request_id", "-")


def _draft_out(d: OnboardingDraft) -> dict:
    return OnboardingDraftOut(
        id=str(d.id),
        current_stage=d.current_stage,
        status=d.status,
        version=d.version,
        business_info=d.business_info or {},
        industry_code=d.industry_code,
        business_config=d.business_config or {},
        tenant_id=str(d.tenant_id) if d.tenant_id else None,
        provisioning_job_id=str(d.provisioning_job_id) if d.provisioning_job_id else None,
        expires_at=d.expires_at,
        updated_at=d.updated_at,
    ).model_dump(mode="json")


@router.post("/drafts", status_code=status.HTTP_201_CREATED)
async def create_draft(
    body: CreateDraftRequest,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = OnboardingService(session)
    draft = await svc.create_draft(
        owner=principal.user,
        business_info=body.business_info,
        industry_code=body.industry_code,
        business_config=body.business_config,
    )
    return {"success": True, "data": {"draft": _draft_out(draft)}, "request_id": _req_id(request)}


@router.get("/drafts")
async def list_drafts(
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = OnboardingService(session)
    drafts = await svc.list_own_drafts(owner_id=principal.user.id)
    return {"success": True, "data": {"drafts": [_draft_out(d) for d in drafts]}, "request_id": _req_id(request)}


@router.get("/drafts/{draft_id}")
async def get_draft(
    draft_id: uuid.UUID,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = OnboardingService(session)
    draft = await svc.get_own_draft(owner_id=principal.user.id, draft_id=draft_id)
    return {"success": True, "data": {"draft": _draft_out(draft)}, "request_id": _req_id(request)}


@router.patch("/drafts/{draft_id}")
async def update_draft(
    draft_id: uuid.UUID,
    body: UpdateDraftRequest,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = OnboardingService(session)
    draft = await svc.update_draft(
        owner_id=principal.user.id,
        draft_id=draft_id,
        expected_version=body.version,
        current_stage=body.current_stage,
        business_info=body.business_info,
        industry_code=body.industry_code,
        business_config=body.business_config,
    )
    return {"success": True, "data": {"draft": _draft_out(draft)}, "request_id": _req_id(request)}


@router.post("/drafts/{draft_id}/validate")
async def validate_draft(
    draft_id: uuid.UUID,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = OnboardingService(session)
    draft = await svc.get_own_draft(owner_id=principal.user.id, draft_id=draft_id)
    svc.validate_draft_completeness(draft)
    return {"success": True, "data": {"valid": True}, "request_id": _req_id(request)}


@router.post("/drafts/{draft_id}/submit", status_code=status.HTTP_202_ACCEPTED)
async def submit_draft(
    draft_id: uuid.UUID,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    svc = OnboardingService(session)
    draft, job = await svc.submit_draft(
        owner=principal.user,
        draft_id=draft_id,
        idempotency_key=request.headers.get("Idempotency-Key"),
    )
    # Execute durable provisioning pipeline
    prov_svc = TenantProvisioningService(session)
    await prov_svc.execute_job(job.id)
    await session.refresh(job)
    await session.refresh(draft)
    return {
        "success": True,
        "data": {
            "draft": _draft_out(draft),
            "job": {
                "id": str(job.id),
                "state": job.state,
                "current_stage": job.current_stage,
                "progress_pct": job.progress_pct,
                "error_code": job.error_code,
                "last_error": job.last_error,
            },
        },
        "request_id": _req_id(request),
    }


@router.get("/jobs/{job_id}")
async def get_onboarding_job(
    job_id: uuid.UUID,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(get_current_principal),
    session: AsyncSession = Depends(get_master_session),
) -> dict:
    job = (
        await session.execute(
            select(ProvisioningJob)
            .join(Tenant, Tenant.id == ProvisioningJob.tenant_id)
            .where(ProvisioningJob.id == job_id, Tenant.owner_user_id == principal.user.id)
        )
    ).scalar_one_or_none()
    if job is None:
        from app.core.exceptions import NotFoundError

        raise NotFoundError("Provisioning job not found", code="JOB_NOT_FOUND")

    events = (
        (
            await session.execute(
                select(ProvisioningJobEvent)
                .where(ProvisioningJobEvent.job_id == job.id)
                .order_by(ProvisioningJobEvent.created_at.asc())
            )
        )
        .scalars()
        .all()
    )
    tenant = (await session.execute(select(Tenant).where(Tenant.id == job.tenant_id))).scalar_one()
    return {
        "success": True,
        "data": {
            "job": {
                "id": str(job.id),
                "tenant_id": str(job.tenant_id),
                "tenant_code": tenant.tenant_code,
                "business_name": tenant.display_name or tenant.business_name,
                "state": job.state,
                "current_stage": job.current_stage,
                "progress_pct": job.progress_pct,
                "attempts": job.attempts,
                "error_code": job.error_code,
                "last_error": job.last_error,
                "events": [
                    {
                        "stage": e.stage,
                        "status": e.status,
                        "message": e.message,
                        "created_at": e.created_at.isoformat(),
                    }
                    for e in events
                ],
            }
        },
        "request_id": _req_id(request),
    }
