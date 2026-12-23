# VKR36 — Phase 04 Multi-Tenancy, Onboarding & Super Admin Architecture

**Organization:** AkashaVyom Labs  
**Phase:** 04 — Multi-tenancy, Business Onboarding & Platform Super Admin  
**Database Topology:** Central Master DB (`vkr36_master`) + Dedicated Isolated Database per Tenant (`vkr36_tenant_<code >`)

---

## 1. Six-Stage Business Onboarding & Durable Provisioning Flow

```mermaid
flowchart LR
    S1["1. Owner Info\n(Verified Auth User)"] --> S2["2. Business Info\n(Legal, GSTIN Format, City)"]
    S2 --> S3["3. Industry Selection\n(AGRO / AQUA / RETAIL)"]
    S3 --> S4["4. Configuration\n(INR, FY Apr-Mar, Branch/WH)"]
    S4 --> S5["5. Durable Provisioning\n(PostgreSQL State Machine)"]
    S5 --> S6["6. Setup Complete\n(Workspace Active)"]
```

### Provisioning State Machine

```mermaid
stateDiagram-v2
    [*] --> queued
    queued --> validating: Check capacity & industry
    validating --> provisioning: Create DB & restricted role
    provisioning --> migrating: Run alembic-tenant.ini
    migrating --> initializing: Seed BusinessProfile, Branch, WH, RBAC
    initializing --> verifying: Verify restricted role connectivity
    verifying --> completed: Activate Tenant & BUSINESS_OWNER
    validating --> failed
    provisioning --> failed
    migrating --> failed
    initializing --> failed
    verifying --> failed
    failed --> retry_pending: Super Admin / authorized retry
    retry_pending --> validating
```

---

## 2. Strict Tenant & Control-Plane Boundaries

1. **Master Control Plane (`vkr36_master`):** Stores `tenants`, `tenant_databases` (credential *references* only, never plaintext passwords), `tenant_memberships`, `onboarding_drafts`, `provisioning_jobs`, `tenant_invitations`, `tenant_lifecycle_events`, `tenant_migration_runs`, `feature_flags`, `plans`, `subscriptions`, `usage_metrics`, and `platform_audit_logs`.
2. **Tenant Data Plane (`vkr36_tenant_*`):** Stores `business_profile`, `branches`, `warehouses`, `roles`, `permissions`, `role_permissions`, `user_roles`, `audit_logs`, `outbox_events`, and `tenant_settings`.
3. **Zero Cross-Boundary Leakage:**
   - `PLATFORM_SUPER_ADMIN` can manage tenant lifecycle, migrations, feature flags, and view audit logs, but has **no** automatic access to tenant business tables.
   - Tenant credentials have `CONNECT` revoked from `PUBLIC` and cannot access `vkr36_master` or sibling tenant databases.
   - Suspending or archiving a tenant immediately sets `TenantDatabase.is_active = false` and evicts its cached SQLAlchemy engine via `TenantConnectionManager.dispose_tenant()`.

