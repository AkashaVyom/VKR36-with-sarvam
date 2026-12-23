# VKR36 — RBAC & Permission Matrix Policy

- **Deny by Default:** Every protected endpoint requires explicit `require_platform_permission` or `require_permission`.
- **Platform vs. Tenant Separation:** `PLATFORM_SUPER_ADMIN` holds `platform.*` permissions only and cannot access tenant records without an active `tenant_memberships` row.
- **Object Ownership:** `enforce_resource_owner` restricts `CUSTOMER` role users to their own `user_id` records.

