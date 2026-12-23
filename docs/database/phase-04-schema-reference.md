# VKR36 — Phase 04 Database Schema Reference

**Master Migration:** `0003_master_phase04` (`alembic-master.ini`)  
**Tenant Migration:** `0002_tenant_phase04` (`alembic-tenant.ini`)

---

## 1. Master Database Extensions (`vkr36_master`)

```mermaid
erDiagram
    users ||--o{ onboarding_drafts : owns
    users ||--o{ tenant_memberships : belongs
    industries ||--o{ tenants : categorizes
    tenants ||--|| tenant_databases : maps_to
    tenants ||--o{ provisioning_jobs : tracks
    provisioning_jobs ||--o{ provisioning_job_events : logs
    tenants ||--o{ tenant_invitations : issues
    tenants ||--o{ tenant_lifecycle_events : records
    tenants ||--o{ tenant_migration_runs : tracks
    tenants ||--o{ tenant_feature_flags : overrides
    feature_flags ||--o{ tenant_feature_flags : defines
    plans ||--o{ subscriptions : governs
    tenants ||--o| subscriptions : subscribes
    tenants ||--o{ usage_metrics : measures
```

| Table | Purpose |
|---|---|
| `onboarding_drafts` | Persistent 6-stage onboarding state with optimistic `version` locking |
| `provisioning_job_events` | Stage-level progress & error history for each provisioning job |
| `tenant_invitations` | SHA-256 hashed single-use employee invitation tokens (`72h` expiry) |
| `tenant_lifecycle_events` | Immutable history of `pending`/`provisioning`/`active`/`suspended`/`archived` transitions |
| `tenant_migration_runs` | Per-tenant Alembic revision upgrade audit trail |
| `tenant_feature_flags` | Per-tenant overrides over global `feature_flags` |
| `plans` & `subscriptions` | Non-billing commercial plan metadata (`pilot_dev` seeded) |
| `usage_metrics` | Measured platform usage metrics |

---

## 2. Tenant Database Extensions (`vkr36_tenant_*`)

Migration `0002_tenant_phase04` extends `business_profile` with:
- `display_name`, `business_type`, `business_email`, `business_phone`
- `address_line`, `state`, `district`, `city`, `postal_code`
- `financial_year_start_month`, `currency`, `timezone`, `invoice_prefix`, `payment_terms_days`, `default_language`, `config_version`

