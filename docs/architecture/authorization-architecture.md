# VKR36 — Authorization & RBAC Architecture (Phase 03)

## Trusted Tenant Context & Membership Validation

```mermaid
flowchart TD
  Req["Incoming Request + HttpOnly JWT"] --> Auth["get_current_principal(): Verify JWT, Session & Account Status"]
  Auth --> Route{Platform or Tenant Route?}
  Route -->|Platform| Plat["require_platform_permission(): Check PLATFORM_SUPER_ADMIN + platform.*"]
  Route -->|Tenant| Mem["resolve_trusted_tenant_context(): Query tenant_memberships in vkr36_master"]
  Mem -->|Not a member / inactive| Deny404["404 Fail Closed"]
  Mem -->|Active membership| Ctx["Build Immutable TrustedTenantContext (user, session, tenant, role, permissions, db_config)"]
  Ctx --> Perm["require_permission(perm): Verify perm in ctx.permissions"]
  Perm -->|Missing| Deny403["403 Forbidden"]
  Perm -->|Granted| Obj["enforce_resource_owner() if customer-scoped"]
```

## Key Invariants
- Platform roles (`PLATFORM_SUPER_ADMIN`) and tenant roles (`BUSINESS_OWNER`, `BUSINESS_ADMIN`, `MANAGER`, `ACCOUNTANT`, `EMPLOYEE`, `CUSTOMER`) are strictly separated.
- A Platform Super Admin cannot access tenant business data without an active `tenant_memberships` record.
- Frontend permission checks (`hasTenantPermission`) are UI convenience only; FastAPI enforces all permissions server-side.

