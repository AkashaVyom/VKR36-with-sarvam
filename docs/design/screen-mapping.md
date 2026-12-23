# VKR36 — Screen Mapping (16 Reference Screens + Supporting Screens)

| ID | Reference Screen | Stitch Export | Next.js App Router Path(s) | Interface Shell |
| :--- | :--- | :--- | :--- | :--- |
| **UI-001** | Business Workspace Dashboard | `vkr36_business_workspace_dashboard` | `/workspace/[workspaceId]/dashboard` | Business Workspace |
| **UI-002** | Public Homepage | `vkr36_public_homepage` | `/` | Public Marketing |
| **UI-003** | Industry Solutions | `vkr36_agro_industry_solution` | `/solutions/agro`, `/solutions/aqua`, `/solutions/retail` | Public Marketing |
| **UI-004** | AI Calling Agent | `vkr36_ai_calling_agent` | `/ai-calling` | Public Marketing |
| **UI-005** | Login | `vkr36_login` | `/login` | Auth & Onboarding |
| **UI-006** | Business Registration | `vkr36_business_registration` | `/register` | Auth & Onboarding |
| **UI-007** | Business Onboarding | `vkr36_business_onboarding` | `/onboarding` | Auth & Onboarding |
| **UI-008** | Workspace Selection | `vkr36_workspace_selection` | `/workspaces` | Auth & Onboarding |
| **UI-009** | Platform Super Admin | `vkr36_platform_super_admin` | `/platform/dashboard` | Platform Super Admin |
| **UI-010** | Products & Inventory | `vkr36_products_and_inventory` | `/workspace/[workspaceId]/products`, `/inventory`, `/inventory/batches`, `/inventory/warehouses`, `/inventory/movements` | Business Workspace |
| **UI-011** | Orders & Billing | `vkr36_orders_and_billing` | `/workspace/[workspaceId]/orders`, `/orders/ai-captured`, `/quotations`, `/billing`, `/dispatch` | Business Workspace |
| **UI-012** | Credit Ledger | `vkr36_credit_ledger_and_payments` | `/workspace/[workspaceId]/ledger`, `/payments`, `/credit-approvals` | Business Workspace |
| **UI-013** | AI Command Centre | `vkr36_ai_command_centre` | `/workspace/[workspaceId]/ai`, `/ai/agents`, `/ai/workflows`, `/ai/approvals`, `/ai/tools`, `/ai/knowledge`, `/ai/logs` | AI Command Centre |
| **UI-014** | Sarvam Calling Centre | `vkr36_calling_centre` | `/workspace/[workspaceId]/calling`, `/calling/live`, `/calling/agents`, `/calling/history`, `/calling/scheduled`, `/calling/usage` | Calling Centre |
| **UI-015** | Customer Portal | `vkr36_customer_portal` | `/customer/[workspaceId]/dashboard`, `/catalogue`, `/cart`, `/orders`, `/invoices`, `/payments`, `/support` | Customer Portal |
| **UI-016** | Business Analytics | `vkr36_business_analytics` | `/workspace/[workspaceId]/analytics` | Business Workspace |

## Supporting Screens Mapped
- Workspace Supporting: `/workspace/[workspaceId]/customers`, `/suppliers`, `/purchases`, `/employees`, `/notifications`, `/settings`, `/profile`
- Auth Supporting: `/forgot-password`, `/reset-password`, `/verify-email`
- System Status: `/access-denied` (`403`), `not-found.tsx` (`404`), `/service-unavailable` (`503`)

