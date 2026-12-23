"""Durable PostgreSQL-backed provisioning worker with lease recovery (Phase 04)."""

import argparse
import asyncio
import logging
import os
import socket
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import ProvisioningState
from app.database.master import get_master_session_factory
from app.models.master.models import ProvisioningJob, ProvisioningJobEvent
from app.services.provisioning import TenantProvisioningService

logger = logging.getLogger("vkr36.workers.provisioning")

IN_FLIGHT_STATES = (
    ProvisioningState.VALIDATING.value,
    ProvisioningState.PROVISIONING.value,
    ProvisioningState.MIGRATING.value,
    ProvisioningState.INITIALIZING.value,
    ProvisioningState.VERIFYING.value,
)


async def recover_stale_jobs(session: AsyncSession) -> list[uuid.UUID]:
    """
    Detect interrupted provisioning jobs whose execution lease expired
    and transition them to retry_pending without duplicating tenants or DBs.
    """
    now = datetime.now(UTC)
    stmt = (
        select(ProvisioningJob)
        .where(
            ProvisioningJob.state.in_(IN_FLIGHT_STATES),
            ProvisioningJob.lease_expires_at.is_not(None),
            ProvisioningJob.lease_expires_at < now,
        )
        .with_for_update(skip_locked=True)
    )
    stale_jobs = list((await session.execute(stmt)).scalars().all())
    recovered_ids: list[uuid.UUID] = []
    for job in stale_jobs:
        job.state = ProvisioningState.RETRY_PENDING.value
        job.locked_by = None
        job.locked_at = None
        job.lease_expires_at = None
        session.add(
            ProvisioningJobEvent(
                job_id=job.id,
                stage=job.current_stage,
                status="retrying",
                message="Recovered stale provisioning lease after worker interruption.",
            )
        )
        recovered_ids.append(job.id)
    if recovered_ids:
        await session.commit()
        logger.warning("Recovered %d stale provisioning job(s): %s", len(recovered_ids), recovered_ids)
    return recovered_ids


async def claim_next_job(session: AsyncSession, worker_id: str) -> ProvisioningJob | None:
    """Atomically claim the next queued or retry_pending job using FOR UPDATE SKIP LOCKED."""
    stmt = (
        select(ProvisioningJob)
        .where(ProvisioningJob.state.in_([ProvisioningState.QUEUED.value, ProvisioningState.RETRY_PENDING.value]))
        .order_by(ProvisioningJob.created_at.asc())
        .limit(1)
        .with_for_update(skip_locked=True)
    )
    job = (await session.execute(stmt)).scalar_one_or_none()
    if job is None:
        return None
    now = datetime.now(UTC)
    job.locked_by = worker_id
    job.locked_at = now
    job.lease_expires_at = now + timedelta(minutes=5)
    await session.commit()
    return job


async def run_worker_once(session: AsyncSession, worker_id: str | None = None) -> uuid.UUID | None:
    """Recover any stale leases, then claim and execute one pending job."""
    wid = worker_id or f"{socket.gethostname()}-{os.getpid()}"
    await recover_stale_jobs(session)
    job = await claim_next_job(session, wid)
    if job is None:
        return None
    await TenantProvisioningService(session).execute_job(job.id)
    return job.id


async def run_worker_loop(poll_seconds: float = 3.0, once: bool = False) -> None:
    """Lightweight PostgreSQL-backed worker loop (tuned for i3 / 8 GB RAM)."""
    factory = get_master_session_factory()
    wid = f"{socket.gethostname()}-{os.getpid()}"
    logger.info("Provisioning worker started (%s, once=%s)", wid, once)
    while True:
        async with factory() as session:
            processed = await run_worker_once(session, wid)
        if once:
            break
        if processed is None:
            await asyncio.sleep(poll_seconds)


def main() -> None:
    parser = argparse.ArgumentParser(description="VKR36 durable tenant provisioning worker")
    parser.add_argument("--once", action="store_true", help="Process at most one job and exit")
    parser.add_argument("--poll-seconds", type=float, default=3.0)
    args = parser.parse_args()
    asyncio.run(run_worker_loop(poll_seconds=args.poll_seconds, once=args.once))


if __name__ == "__main__":
    main()
