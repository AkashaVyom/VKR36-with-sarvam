"""Encrypted tenant database passwords.

Revision ID: 0004_master_tenant_secrets
Revises: 0003_master_phase04
Create Date: 2026-12-23
"""

import sqlalchemy as sa
from alembic import op

revision = "0004_master_tenant_secrets"
down_revision = "0003_master_phase04"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "tenant_secrets",
        sa.Column("credential_ref", sa.String(255), primary_key=True),
        sa.Column("ciphertext", sa.Text(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("tenant_secrets")
