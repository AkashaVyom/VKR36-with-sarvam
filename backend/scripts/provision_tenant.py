"""Internal CLI for provisioning an isolated tenant PostgreSQL database."""

import argparse
import asyncio
import os
import subprocess
import sys

from sqlalchemy import select

from app.core.constants import IndustryCode, ProvisioningState
from app.database.master import dispose_master_engine, get_master_session_factory
from app.database.tenant_secrets import save_tenant_secret
from app.models.master.models import Tenant, TenantDatabase
from app.services.provisioning import TenantProvisioningService, validate_state_transition


async def provision_tenant_cli(tenant_code: str, business_name: str, industry: IndustryCode) -> None:
    factory = get_master_session_factory()
    async with factory() as session:
        svc = TenantProvisioningService(session)
        job = await svc.register_job(
            tenant_code=tenant_code,
            business_name=business_name,
            industry_code=industry,
            idempotency_key=f"cli-provision-{tenant_code.lower()}",
        )
        tenant = (await session.execute(select(Tenant).where(Tenant.id == job.tenant_id))).scalar_one()
        db_meta = (
            await session.execute(select(TenantDatabase).where(TenantDatabase.tenant_id == tenant.id))
        ).scalar_one()

        if job.state == ProvisioningState.ACTIVE.value:
            print(f"Tenant '{tenant.tenant_code}' is already active (DB: {db_meta.db_name}).")
            return

        if job.state != ProvisioningState.PROVISIONING.value:
            job.state = ProvisioningState.PROVISIONING.value
            job.attempts += 1
            await session.commit()

        try:
            pwd = await svc.provision_postgres_database(db_meta.db_name, db_meta.db_username)
            validate_state_transition(ProvisioningState.PROVISIONING, ProvisioningState.MIGRATING)
            job.state = ProvisioningState.MIGRATING.value
            await session.commit()

            ssl_q = "?ssl=require" if db_meta.db_host not in ("127.0.0.1", "localhost") else ""
            tenant_dsn = (
                f"postgresql+asyncpg://{db_meta.db_username}:{pwd}"
                f"@{db_meta.db_host}:{db_meta.port}/{db_meta.db_name}{ssl_q}"
            )
            subprocess.run(
                [
                    sys.executable,
                    "-m",
                    "alembic",
                    "-c",
                    "alembic-tenant.ini",
                    "-x",
                    f"dsn={tenant_dsn}",
                    "upgrade",
                    "head",
                ],
                check=True,
            )

            validate_state_transition(ProvisioningState.MIGRATING, ProvisioningState.INITIALIZING)
            job.state = ProvisioningState.INITIALIZING.value
            await session.commit()

            validate_state_transition(ProvisioningState.INITIALIZING, ProvisioningState.ACTIVE)
            job.state = ProvisioningState.ACTIVE.value
            tenant.status = "active"
            db_meta.is_active = True
            await session.commit()
            os.environ[db_meta.credential_ref] = pwd
            await save_tenant_secret(session, db_meta.credential_ref, pwd)
            await session.commit()
            print(f"Provisioned tenant '{tenant.tenant_code}' -> DB '{db_meta.db_name}' (state=active).")
        except Exception as exc:
            job.state = ProvisioningState.FAILED.value
            job.last_error = str(exc)[:500]
            tenant.status = "failed"
            await session.commit()
            raise
    await dispose_master_engine()


def main() -> None:
    parser = argparse.ArgumentParser(description="Provision a VKR36 tenant database")
    parser.add_argument("--code", required=True, help="Immutable tenant code (e.g. agro_demo)")
    parser.add_argument("--name", required=True, help="Legal business name")
    parser.add_argument("--industry", required=True, choices=["AGRO", "AQUA", "RETAIL"])
    args = parser.parse_args()
    asyncio.run(provision_tenant_cli(args.code, args.name, IndustryCode(args.industry)))


if __name__ == "__main__":
    main()
