"""Payments, bill discount, public shop settings and choice of AI service.

Revision ID: 0005_tenant_billing
Revises: 0004_tenant_agent
Create Date: 2026-12-23 23:31:50.406569
"""

import sqlalchemy as sa
from alembic import op

revision = "0005_tenant_billing"
down_revision = "0004_tenant_agent"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "shop_settings",
        sa.Column("id", sa.Integer(), autoincrement=False, nullable=False),
        sa.Column("upi_id", sa.String(length=100), nullable=True),
        sa.Column("public_enabled", sa.Boolean(), nullable=False),
        sa.Column("public_show_price", sa.Boolean(), nullable=False),
        sa.Column("public_chat", sa.Boolean(), nullable=False),
        sa.Column("public_daily_messages", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_shop_settings")),
    )
    op.create_table(
        "payments",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("number", sa.String(length=32), nullable=False),
        sa.Column("sale_id", sa.Uuid(), nullable=False),
        sa.Column("method", sa.String(length=16), nullable=False),
        sa.Column("amount", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("reference", sa.String(length=100), nullable=True),
        sa.Column("pay_date", sa.Date(), nullable=False),
        sa.Column("reverses_id", sa.Uuid(), nullable=True),
        sa.Column("idempotency_key", sa.String(length=80), nullable=True),
        sa.Column("created_by", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("amount <> 0", name=op.f("ck_payments_amount_not_zero")),
        sa.ForeignKeyConstraint(
            ["reverses_id"], ["payments.id"], name=op.f("fk_payments_reverses_id_payments"), ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(["sale_id"], ["sales.id"], name=op.f("fk_payments_sale_id_sales"), ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_payments")),
        sa.UniqueConstraint("idempotency_key", name=op.f("uq_payments_idempotency_key")),
        sa.UniqueConstraint("number", name=op.f("uq_payments_number")),
        sa.UniqueConstraint("reverses_id", name=op.f("uq_payments_reverses_id")),
    )
    op.create_index(op.f("ix_payments_pay_date"), "payments", ["pay_date"], unique=False)
    op.create_index(op.f("ix_payments_sale_id"), "payments", ["sale_id"], unique=False)
    op.add_column("agent_settings", sa.Column("provider", sa.String(length=16), server_default="auto", nullable=False))
    op.add_column("sales", sa.Column("discount", sa.Numeric(precision=14, scale=2), server_default="0", nullable=False))
    # Upgrades run as the provisioning user, so give the tenant's own role (the database owner) access.
    op.execute(
        """
        DO $$
        DECLARE tenant_role name;
        BEGIN
            SELECT pg_get_userbyid(datdba) INTO tenant_role FROM pg_database WHERE datname = current_database();
            EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO %I', tenant_role);
            EXECUTE format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO %I', tenant_role);
        END $$
        """
    )


def downgrade() -> None:
    op.drop_column("sales", "discount")
    op.drop_column("agent_settings", "provider")
    op.drop_index(op.f("ix_payments_sale_id"), table_name="payments")
    op.drop_index(op.f("ix_payments_pay_date"), table_name="payments")
    op.drop_table("payments")
    op.drop_table("shop_settings")
