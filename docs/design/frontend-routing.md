# VKR36 — Frontend Routing Architecture

Next.js App Router (`frontend/src/app/`) organized by interface boundary:

1. **`(public)/`** — Public Marketing Website (`PublicLayout`)
   - `/` (UI-002 Homepage)
   - `/solutions/[industry]` (`agro`, `aqua`, `retail` — UI-003)
   - `/ai-calling` (UI-004 AI Calling Agent)
2. **`(auth)/`** — Authentication (`AuthLayout`)
   - `/login` (UI-005), `/register` (UI-006)
   - `/forgot-password`, `/reset-password`, `/verify-email`
3. **`onboarding/`** — Business Onboarding (`AuthLayout`)
   - `/onboarding` (UI-007 — 6-stage wizard)
4. **`workspaces/`** — Workspace Selection (`AuthLayout`)
   - `/workspaces` (UI-008)
5. **`platform/`** — Platform Super Admin (`PlatformLayout`)
   - `/platform/dashboard` (UI-009)
6. **`workspace/[workspaceId]/`** — Business Workspace (`WorkspaceLayout`)
   - `/dashboard` (UI-001)
   - `/products`, `/inventory`, `/inventory/batches`, `/inventory/warehouses`, `/inventory/movements` (UI-010)
   - `/orders`, `/orders/ai-captured`, `/quotations`, `/billing`, `/dispatch` (UI-011)
   - `/ledger`, `/payments`, `/credit-approvals` (UI-012)
   - `/ai`, `/ai/agents`, `/ai/workflows`, `/ai/approvals`, `/ai/tools`, `/ai/knowledge`, `/ai/logs` (UI-013 — `AiWorkspaceLayout`)
   - `/calling`, `/calling/live`, `/calling/agents`, `/calling/history`, `/calling/scheduled`, `/calling/usage` (UI-014 — `AiWorkspaceLayout`)
   - `/analytics` (UI-016)
   - Supporting: `/customers`, `/suppliers`, `/purchases`, `/employees`, `/notifications`, `/settings`, `/profile`
7. **`customer/[workspaceId]/`** — Customer Portal (`CustomerPortalLayout`)
   - `/dashboard`, `/catalogue`, `/cart`, `/orders`, `/invoices`, `/payments`, `/support` (UI-015)
8. **System Status Routes**
   - `/access-denied`, `/service-unavailable`, `not-found.tsx`

