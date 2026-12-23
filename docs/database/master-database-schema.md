# VKR36 — Master Database Schema (`vkr36_master`)

## Implemented Tables (Phase 02)

| Table | Purpose |
| :--- | :--- |
| `industries` | Approved industries (`AGRO`, `AQUA`, `RETAIL`) |
| `tenants` | Business tenant registry and lifecycle status |
| `tenant_databases` | Isolated DB metadata & `credential_ref` (no plaintext passwords) |
| `users` | Central user identity foundation |
| `platform_roles` | Platform & foundational role definitions |
| `tenant_memberships` | User-to-tenant membership mapping |
| `provisioning_jobs` | Idempotent provisioning state machine (`pending` -> `active` / `failed`) |
| `feature_flags` | Platform & tenant-scoped feature flags |
| `platform_audit_logs` | Platform administrative audit trail |
| `system_settings` | Non-secret platform configuration |

## Entity-Relationship Diagram (Implemented)

```mermaid
erDiagram
  industries ||--o{ tenants : classifies
  tenants ||--o| tenant_databases : owns
  tenants ||--o{ provisioning_jobs : tracks
  tenants ||--o{ tenant_memberships : scopes
  users ||--o{ tenant_memberships : belongs_to
  platform_roles ||--o{ tenant_memberships : grants
  tenants ||--o{ feature_flags : configures
```

## Future Planned Tables (Deferred to Phase 03/04+)
- `plans`, `subscriptions`, `usage_metrics`, `support_tickets`

