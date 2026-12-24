"""Alembic Tenant DB migration environment (TenantBase metadata only)."""

import asyncio
from logging.config import fileConfig

from alembic import context
from sqlalchemy import pool
from sqlalchemy.ext.asyncio import async_engine_from_config

from app.database.base import TenantBase
from app.models.tenant import agent as _agent_models  # noqa: F401
from app.models.tenant import billing as _billing_models  # noqa: F401
from app.models.tenant import commerce as _commerce_models  # noqa: F401
from app.models.tenant import models as _tenant_models  # noqa: F401

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = TenantBase.metadata


def get_url() -> str:
    x_args = context.get_x_argument(as_dictionary=True)
    dsn = x_args.get("dsn")
    if not dsn:
        raise RuntimeError("Tenant migrations require explicit -x dsn=<tenant_postgresql_dsn>.")
    return dsn


def run_migrations_offline() -> None:
    context.configure(
        url=get_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection) -> None:
    context.configure(connection=connection, target_metadata=target_metadata)
    with context.begin_transaction():
        context.run_migrations()


async def run_migrations_online() -> None:
    configuration = config.get_section(config.config_ini_section) or {}
    configuration["sqlalchemy.url"] = get_url()
    connectable = async_engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)
    await connectable.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    asyncio.run(run_migrations_online())
