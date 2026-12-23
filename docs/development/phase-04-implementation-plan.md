# VKR36 — Phase 04 Implementation Plan

**Phase:** Phase 04 — Multi-tenancy, Business Onboarding and Super Admin  
**Organization:** AkashaVyom Labs  
**Authorized Budget:** INR 0

---

## Milestones

- **04-A:** Neon capacity assessment, security debt register, implementation plan
- **04-B:** Master & Tenant schema extensions (`0003_master_phase04` & `0002_tenant_phase04`), persistent 6-stage `onboarding_drafts` + APIs
- **04-C:** Durable `ProvisioningService` + PostgreSQL-backed job state machine (`queued` -> `validating` -> `provisioning` -> `migrating` -> `initializing` -> `verifying` -> `completed` / `failed` / `retry_pending` / `cancelled`) + stage events
- **04-D:** Owner membership assignment, workspace activation, and workspace selection refresh
- **04-E:** Configuration-driven Industry Engine (`app/industries/{registry,agro,aqua,retail}.py`) + tenant DB initialization (`business_profile`, `branches`, `warehouses`, `roles`, `permissions`, `role_permissions`, `user_roles`, `tenant_settings`, `audit_logs`)
- **04-F:** Employee invitations (`tenant_invitations`), acceptance, role updates, suspend/reactivate/revoke memberships, last-owner protection
- **04-G:** Tenant lifecycle (`pending`, `provisioning`, `active`, `suspended`, `failed`, `archived`) + `tenant_lifecycle_events` + immediate access enforcement
- **04-H:** Tenant migration management (`tenant_migration_runs`, revision tracking, safe upgrade/retry)
- **04-I:** Platform feature flags (`feature_flags`, `tenant_feature_flags`), non-billing plans/subscriptions, measurable `usage_metrics`, bounded infrastructure health
- **04-J:** Platform Super Admin APIs + Frontend wiring (`/onboarding`, `/workspaces`, `/platform/*`, `/workspace/[id]/employees`, `/workspace/[id]/settings`, `/workspace/[id]/dashboard`)
- **04-K:** Ruff, Pytest (unit + live PG onboarding/provisioning/lifecycle/invitations/isolation), Playwright, TypeScript, ESLint, production build, `npm audit`, `pip check` / `pip-audit`
- **04-L:** Phase 04 architecture, database (Mermaid ERDs), API, security, testing, and completion reports

