# VKR36 — Tenant Database Schema (`vkr36_tenant_*`)

## Implemented Foundation Tables (Phase 02)

| Table | Purpose |
| :--- | :--- |
| `business_profile` | Tenant legal name, industry code, GSTIN, default language |
| `branches` | Business branches |
| `warehouses` | Godowns/warehouses linked to branches |
| `roles` | Tenant-scoped RBAC roles |
| `permissions` | Fine-grained permission codes |
| `role_permissions` | Role-to-permission join table |
| `user_roles` | References central master `users.id` UUID (no cross-DB FK) |
| `audit_logs` | Tenant-scoped audit trail |
| `outbox_events` | Transactional outbox for async events |
| `tenant_settings` | Tenant-level JSON settings |

## Entity-Relationship Diagram (Implemented)

```mermaid
erDiagram
  branches ||--o{ warehouses : contains
  roles ||--o{ role_permissions : has
  permissions ||--o{ role_permissions : granted_by
  roles ||--o{ user_roles : assigned_to
```

## Future Planned Tables (Deferred to Phases 03–04)
- **Catalog & Inventory:** `products`, `categories`, `product_aliases`, `units`, `product_units`, `inventory`, `batches`, `stock_movements`, `stock_adjustments`
- **Trade & Finance:** `customers`, `suppliers`, `purchase_orders`, `sales_orders`, `invoices`, `ledger_accounts`, `ledger_entries`, `payments`, `returns`
- **AI & Voice:** `ai_sessions`, `agent_runs`, `tool_executions`, `documents`, `calling_agents`, `call_sessions`, `call_transcripts`

