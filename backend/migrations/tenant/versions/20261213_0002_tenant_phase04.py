"""Phase 04 Tenant DB business_profile extensions.

Revision ID: 0002_tenant_phase04
Revises: 0001_tenant_foundation
Create Date: 2026-12-13
"""

import sqlalchemy as sa
from alembic import op

revision = "0002_tenant_phase04"
down_revision = "0001_tenant_foundation"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("business_profile", sa.Column("display_name", sa.String(200), nullable=True))
    op.add_column("business_profile", sa.Column("business_type", sa.String(64), nullable=True))
    op.add_column("business_profile", sa.Column("business_email", sa.String(255), nullable=True))
    op.add_column("business_profile", sa.Column("business_phone", sa.String(32), nullable=True))
    op.add_column("business_profile", sa.Column("address_line", sa.Text(), nullable=True))
    op.add_column("business_profile", sa.Column("state", sa.String(80), nullable=True))
    op.add_column("business_profile", sa.Column("district", sa.String(80), nullable=True))
    op.add_column("business_profile", sa.Column("city", sa.String(100), nullable=True))
    op.add_column("business_profile", sa.Column("postal_code", sa.String(16), nullable=True))
    op.add_column(
        "business_profile",
        sa.Column("financial_year_start_month", sa.Integer(), nullable=False, server_default="4"),
    )
    op.add_column(
        "business_profile",
        sa.Column("currency", sa.String(8), nullable=False, server_default="INR"),
    )
    op.add_column(
        "business_profile",
        sa.Column("timezone", sa.String(64), nullable=False, server_default="Asia/Kolkata"),
    )
    op.add_column(
        "business_profile",
        sa.Column("invoice_prefix", sa.String(16), nullable=False, server_default="INV"),
    )
    op.add_column(
        "business_profile",
        sa.Column("payment_terms_days", sa.Integer(), nullable=False, server_default="15"),
    )
    op.add_column(
        "business_profile",
        sa.Column("config_version", sa.String(24), nullable=False, server_default="2026.04.1"),
    )


def downgrade() -> None:
    for col in (
        "config_version",
        "payment_terms_days",
        "invoice_prefix",
        "timezone",
        "currency",
        "financial_year_start_month",
        "postal_code",
        "city",
        "district",
        "state",
        "address_line",
        "business_phone",
        "business_email",
        "business_type",
        "display_name",
    ):
        op.drop_column("business_profile", col)
