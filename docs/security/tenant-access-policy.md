# VKR36 — Tenant Access Policy

1. Every tenant-scoped request resolves `TrustedTenantContext` via `vkr36_master.tenant_memberships`.
2. Manipulated workspace URLs or client headers without active membership fail closed with HTTP `404`.
3. Suspended/disabled accounts and inactive memberships are rejected immediately.

