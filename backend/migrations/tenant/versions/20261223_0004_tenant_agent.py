"""AI agent: conversations, order requests, shop information, settings and usage.

Revision ID: 0004_tenant_agent
Revises: 0003_tenant_commerce
Create Date: 2026-12-23 20:52:52.746173
"""

import sqlalchemy as sa
from alembic import op

revision = "0004_tenant_agent"
down_revision = "0003_tenant_commerce"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "agent_conversations",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("channel", sa.String(length=16), nullable=False),
        sa.Column("language", sa.String(length=8), nullable=False),
        sa.Column("state", sa.JSON(), nullable=False),
        sa.Column("needs_person", sa.Boolean(), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("created_by", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_agent_conversations")),
    )
    op.create_index(op.f("ix_agent_conversations_created_at"), "agent_conversations", ["created_at"], unique=False)
    op.create_table(
        "agent_settings",
        sa.Column("id", sa.Integer(), autoincrement=False, nullable=False),
        sa.Column("language", sa.String(length=8), nullable=False),
        sa.Column("share_quantity", sa.Boolean(), nullable=False),
        sa.Column("voice", sa.String(length=32), nullable=False),
        sa.Column("daily_limit", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_agent_settings")),
    )
    op.create_table(
        "agent_usage",
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("calls", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("day", name=op.f("pk_agent_usage")),
    )
    op.create_table(
        "shop_notes",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_shop_notes")),
    )
    op.create_table(
        "agent_messages",
        sa.Column("seq", sa.BigInteger(), sa.Identity(always=True), nullable=False),
        sa.Column("conversation_id", sa.Uuid(), nullable=False),
        sa.Column("role", sa.String(length=8), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("source", sa.String(length=200), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["conversation_id"],
            ["agent_conversations.id"],
            name=op.f("fk_agent_messages_conversation_id_agent_conversations"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("seq", name=op.f("pk_agent_messages")),
    )
    op.create_index(op.f("ix_agent_messages_conversation_id"), "agent_messages", ["conversation_id"], unique=False)
    op.create_table(
        "order_requests",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("number", sa.String(length=32), nullable=False),
        sa.Column("conversation_id", sa.Uuid(), nullable=False),
        sa.Column("product_id", sa.Uuid(), nullable=False),
        sa.Column("qty", sa.Numeric(precision=14, scale=3), nullable=False),
        sa.Column("quoted_price", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("caller_name", sa.String(length=200), nullable=False),
        sa.Column("caller_phone", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("sale_number", sa.String(length=32), nullable=True),
        sa.Column("decided_by", sa.Uuid(), nullable=True),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("qty > 0", name=op.f("ck_order_requests_positive_qty")),
        sa.ForeignKeyConstraint(
            ["conversation_id"],
            ["agent_conversations.id"],
            name=op.f("fk_order_requests_conversation_id_agent_conversations"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["product_id"], ["products.id"], name=op.f("fk_order_requests_product_id_products"), ondelete="RESTRICT"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_order_requests")),
        sa.UniqueConstraint("number", name=op.f("uq_order_requests_number")),
    )
    op.create_index(op.f("ix_order_requests_conversation_id"), "order_requests", ["conversation_id"], unique=False)
    op.create_index(op.f("ix_order_requests_product_id"), "order_requests", ["product_id"], unique=False)
    op.create_index(op.f("ix_order_requests_status"), "order_requests", ["status"], unique=False)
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
    op.drop_index(op.f("ix_order_requests_status"), table_name="order_requests")
    op.drop_index(op.f("ix_order_requests_product_id"), table_name="order_requests")
    op.drop_index(op.f("ix_order_requests_conversation_id"), table_name="order_requests")
    op.drop_table("order_requests")
    op.drop_index(op.f("ix_agent_messages_conversation_id"), table_name="agent_messages")
    op.drop_table("agent_messages")
    op.drop_table("shop_notes")
    op.drop_table("agent_usage")
    op.drop_table("agent_settings")
    op.drop_index(op.f("ix_agent_conversations_created_at"), table_name="agent_conversations")
    op.drop_table("agent_conversations")
