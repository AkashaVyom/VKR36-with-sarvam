# VKR36 — Frontend API Integration Plan

**Planned Backend:** FastAPI + PostgreSQL (Master DB + DB-per-Tenant) + JWT + RBAC  
**API Base Prefix:** `/api/v1` (configured via `NEXT_PUBLIC_API_BASE_URL`)

---

## 1. Integration Boundaries

- **Central API Client (`src/lib/api/client.ts`):** Handles `GET`, `POST`, `PUT`, `PATCH`, `DELETE` with JSON serialization, `X-Tenant-ID` context header (for UX routing only; backend enforces authoritative tenant isolation from JWT/session), structured `ApiError` parsing, and timeout/abort handling.
- **No Unconnected Mutation Fakes:**
  - Authentication (`/login`, `/register`), tenant provisioning (`/onboarding`), financial ledger mutations, and Sarvam outbound calls are clearly marked as **Pending Backend Integration (Phase 02+)**.
  - Demo/fixture data lives strictly in `src/lib/demo/` and is guarded by `NEXT_PUBLIC_ENABLE_DEMO_DATA`. In production mode without a backend, views render an explicit unconnected/empty state rather than silently falling back to demo data.
  - No credentials, tokens, or sensitive financial records are persisted in `localStorage`/`sessionStorage`.

## 2. Planned Endpoint Groups (`/api/v1/...`)

| Domain | Planned Prefix | Status |
| :--- | :--- | :--- |
| Auth & Session | `/api/v1/auth/*` | Pending Phase 02 |
| Tenancy & Onboarding | `/api/v1/workspaces/*`, `/api/v1/onboarding/*` | Pending Phase 02 |
| Platform Super Admin | `/api/v1/platform/*` | Pending Phase 02 |
| Products & Inventory | `/api/v1/products/*`, `/api/v1/inventory/*` | Pending Phase 03 |
| Orders, Billing & Dispatch | `/api/v1/orders/*`, `/api/v1/billing/*` | Pending Phase 03 |
| Ledger & Credit Approvals | `/api/v1/ledger/*`, `/api/v1/payments/*` | Pending Phase 03 |
| AI Command Centre & FastMCP | `/api/v1/ai/*`, `/api/v1/mcp/*` | Pending Phase 04 |
| Sarvam Calling Centre | `/api/v1/calling/*` | Pending Phase 04 |
| Customer Portal | `/api/v1/customer-portal/*` | Pending Phase 04 |
| Analytics | `/api/v1/analytics/*` | Pending Phase 04 |

