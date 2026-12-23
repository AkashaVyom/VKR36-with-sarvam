"""Phase 04 Master DB tables: onboarding, provisioning events, invitations, lifecycle, migrations, plans.

Revision ID: 0003_master_phase04
Revises: 0002_master_auth_rbac
Create Date: 2026-12-13
"""

import sqlalchemy as sa
from alembic import op

revision = "0003_master_phase04"
down_revision = "0002_master_auth_rbac"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("tenants", sa.Column("display_name", sa.String(200), nullable=True))
    op.add_column(
        "tenants",
        sa.Column(
            "owner_user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True
        ),
    )
    op.add_column("tenants", sa.Column("provisioning_status", sa.String(32), nullable=False, server_default="pending"))
    op.add_column("tenants", sa.Column("suspension_reason", sa.Text(), nullable=True))
    op.add_column("tenants", sa.Column("activated_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("tenants", sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True))
    op.drop_constraint("ck_tenants_tenant_status", "tenants", type_="check")
    op.create_check_constraint(
        "ck_tenants_tenant_status",
        "tenants",
        "status IN ('pending', 'provisioning', 'active', 'suspended', 'failed', 'archived')",
    )

    op.add_column("provisioning_jobs", sa.Column("draft_id", sa.Uuid(as_uuid=True), nullable=True))
    op.add_column(
        "provisioning_jobs", sa.Column("current_stage", sa.String(64), nullable=False, server_default="queued")
    )
    op.add_column("provisioning_jobs", sa.Column("progress_pct", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("provisioning_jobs", sa.Column("error_code", sa.String(64), nullable=True))
    op.add_column("provisioning_jobs", sa.Column("locked_by", sa.String(64), nullable=True))
    op.add_column("provisioning_jobs", sa.Column("locked_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("provisioning_jobs", sa.Column("lease_expires_at", sa.DateTime(timezone=True), nullable=True))
    op.drop_constraint("ck_provisioning_jobs_provisioning_state", "provisioning_jobs", type_="check")
    op.create_check_constraint(
        "ck_provisioning_jobs_provisioning_state",
        "provisioning_jobs",
        "state IN ('pending', 'queued', 'validating', 'provisioning', 'migrating', "
        "'initializing', 'verifying', 'completed', 'active', 'failed', 'retry_pending', 'cancelled')",
    )

    op.add_column("feature_flags", sa.Column("industry_code", sa.String(16), nullable=True))
    op.add_column("feature_flags", sa.Column("description", sa.Text(), nullable=True))
    op.add_column(
        "feature_flags", sa.Column("config_version", sa.String(24), nullable=False, server_default="2026.04.1")
    )

    op.create_table(
        "provisioning_job_events",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "job_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("provisioning_jobs.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("stage", sa.String(64), nullable=False),
        sa.Column("status", sa.String(24), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_prov_events_job_time", "provisioning_job_events", ["job_id", "created_at"])

    op.create_table(
        "onboarding_drafts",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "owner_user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("current_stage", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("status", sa.String(24), nullable=False, server_default="in_progress"),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("business_info", sa.JSON(), nullable=False),
        sa.Column("industry_code", sa.String(16), nullable=True),
        sa.Column("business_config", sa.JSON(), nullable=False),
        sa.Column("tenant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="SET NULL"), nullable=True),
        sa.Column("provisioning_job_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('in_progress', 'submitted', 'provisioning', 'completed', 'failed', 'expired')",
            name="ck_onboarding_drafts_onboarding_draft_status",
        ),
    )
    op.create_index("ix_onboarding_drafts_owner", "onboarding_drafts", ["owner_user_id", "status"])

    op.create_table(
        "tenant_invitations",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column(
            "invited_by_user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("invitee_email", sa.String(255), nullable=False),
        sa.Column("role_code", sa.String(48), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("status", sa.String(24), nullable=False, server_default="pending"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_sent_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "status IN ('pending', 'accepted', 'revoked', 'expired')",
            name="ck_tenant_invitations_tenant_invitation_status",
        ),
    )
    op.create_index("ix_tenant_invitations_tenant_email", "tenant_invitations", ["tenant_id", "invitee_email"])

    op.create_table(
        "tenant_lifecycle_events",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("actor_user_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("from_status", sa.String(24), nullable=False),
        sa.Column("to_status", sa.String(24), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "tenant_migration_runs",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("target_revision", sa.String(64), nullable=False),
        sa.Column("applied_revision", sa.String(64), nullable=True),
        sa.Column("status", sa.String(24), nullable=False),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("started_by_user_id", sa.Uuid(as_uuid=True), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_table(
        "tenant_feature_flags",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("flag_key", sa.String(64), nullable=False),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("tenant_id", "flag_key", name="uq_tenant_feature_flag"),
    )

    op.create_table(
        "plans",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("code", sa.String(32), nullable=False, unique=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("classification", sa.String(32), nullable=False, server_default="pilot"),
        sa.Column("employee_limit", sa.Integer(), nullable=False, server_default="10"),
        sa.Column("enabled_modules", sa.JSON(), nullable=False),
        sa.Column("ai_usage_limit", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("calling_usage_limit", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "subscriptions",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "tenant_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("tenants.id", ondelete="CASCADE"),
            nullable=False,
            unique=True,
        ),
        sa.Column("plan_id", sa.Uuid(as_uuid=True), sa.ForeignKey("plans.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("status", sa.String(24), nullable=False, server_default="pilot_active"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "usage_metrics",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=True),
        sa.Column("metric_key", sa.String(64), nullable=False),
        sa.Column("metric_value", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("usage_metrics")
    op.drop_table("subscriptions")
    op.drop_table("plans")
    op.drop_table("tenant_feature_flags")
    op.drop_table("tenant_migration_runs")
    op.drop_table("tenant_lifecycle_events")
    op.drop_index("ix_tenant_invitations_tenant_email", table_name="tenant_invitations")
    op.drop_table("tenant_invitations")
    op.drop_index("ix_onboarding_drafts_owner", table_name="onboarding_drafts")
    op.drop_table("onboarding_drafts")
    op.drop_index("ix_prov_events_job_time", table_name="provisioning_job_events")
    op.drop_table("provisioning_job_events")
    op.drop_column("feature_flags", "config_version")
    op.drop_column("feature_flags", "description")
    op.drop_column("feature_flags", "industry_code")
    op.drop_column("provisioning_jobs", "lease_expires_at")
    op.drop_column("provisioning_jobs", "locked_at")
    op.drop_column("provisioning_jobs", "locked_by")
    op.drop_column("provisioning_jobs", "error_code")
    op.drop_column("provisioning_jobs", "progress_pct")
    op.drop_column("provisioning_jobs", "current_stage")
    op.drop_column("provisioning_jobs", "draft_id")
    op.drop_column("tenants", "archived_at")
    op.drop_column("tenants", "activated_at")
    op.drop_column("tenants", "suspension_reason")
    op.drop_column("tenants", "provisioning_status")
    op.drop_column("tenants", "owner_user_id")
    op.drop_column("tenants", "display_name")
