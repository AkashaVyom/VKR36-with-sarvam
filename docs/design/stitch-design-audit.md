# VKR36 — Stitch Design Audit

**Phase:** Phase 01 (Milestone 01-A)  
**Source Directory:** `docs/design/stitch exports/`  
**Status:** Completed (Original Stitch exports preserved untouched)

---

## 1. Inventory of Exported Screens

All **16 reference screens** have a corresponding `code.html` export under `docs/design/stitch exports/`:

| ID | Stitch Folder | File | Size (bytes) | Reference Screen |
| :--- | :--- | :--- | ---: | :--- |
| UI-001 | `vkr36_business_workspace_dashboard` | `code.html` | 61,003 | Business Workspace Dashboard |
| UI-002 | `vkr36_public_homepage` | `code.html` | 60,583 | Public Homepage |
| UI-003 | `vkr36_agro_industry_solution` | `code.html` | 64,922 | Industry Solutions (Agro template for Agro/Aqua/Retail) |
| UI-004 | `vkr36_ai_calling_agent` | `code.html` | 75,914 | AI Calling Agent |
| UI-005 | `vkr36_login` | `code.html` | 29,772 | Login |
| UI-006 | `vkr36_business_registration` | `code.html` | 37,697 | Business Registration |
| UI-007 | `vkr36_business_onboarding` | `code.html` | 98,681 | Business Onboarding (6 stages) |
| UI-008 | `vkr36_workspace_selection` | `code.html` | 40,342 | Workspace Selection |
| UI-009 | `vkr36_platform_super_admin` | `code.html` | 67,723 | Platform Super Admin |
| UI-010 | `vkr36_products_and_inventory` | `code.html` | 95,178 | Products and Inventory |
| UI-011 | `vkr36_orders_and_billing` | `code.html` | 73,432 | Orders and Billing |
| UI-012 | `vkr36_credit_ledger_and_payments` | `code.html` | 73,157 | Credit Ledger & Payments |
| UI-013 | `vkr36_ai_command_centre` | `code.html` | 61,226 | AI Command Centre |
| UI-014 | `vkr36_calling_centre` | `code.html` | 68,718 | Sarvam Calling Centre |
| UI-015 | `vkr36_customer_portal` | `code.html` | 42,502 | Customer Portal |
| UI-016 | `vkr36_business_analytics` | `code.html` | 53,225 | Business Analytics |

---

## 2. Missing Design Assets & Observations

1. **Missing Screenshots / PDFs / Standalone CSS:** Each Stitch folder contains only `code.html` (no `.png` screenshots, `.pdf` exports, or separate `.css` files).
2. **External CDN Logo URLs:** All `<img>` tags in the `code.html` exports reference external `https://lh3.googleusercontent.com/aida/...` URLs for the VKR36 logo. To ensure offline reliability and zero external image dependencies, we will bundle a local SVG logo (`frontend/public/logos/vkr36-logo.svg`) and a reusable `<Vkr36Logo />` component matching the `#0B1F3A` / `#2563EB` brand identity.
3. **Icon Library Alignment:** Stitch exports use `Material Symbols Outlined` via Google Fonts CDN; per Phase 01 requirements, we will use **Lucide icons** (`lucide-react`) across all React components.
4. **Typography Consistency:** Stitch exports define `Inter`, `JetBrains Mono`, `Noto Sans Telugu`, and `Noto Sans Devanagari`. These will be loaded cleanly via `next/font/google` in Next.js App Router.
5. **Industry Template Reuse (UI-003):** Only `vkr36_agro_industry_solution` was exported for industry solutions. As specified, it will serve as the single reusable template driving `/solutions/agro`, `/solutions/aqua`, and `/solutions/retail` via configuration.

---

## 3. Extracted Common Patterns

- **Six Distinct Application Shells:**
  1. Public Marketing Shell (top nav + sticky header + multi-section landing + footer)
  2. Auth & Onboarding Shell (centered card / stepper layout with brand mark & language/theme toggles)
  3. Platform Super Admin Shell (global platform sidebar + tenant/system health header)
  4. Business Workspace Shell (industry-aware sidebar + workspace/branch switcher + top search/notifications/profile)
  5. AI & Calling Sub-Navigation Shell (nested module tabs within authorized Business Workspace)
  6. Customer Portal Shell (mobile-first bottom nav + top header + cart badge)
- **Consistent Token System:** Both `light` and `dark` class-based color tokens (`light-surface`, `dark-surface`, `primary-brand: #0B1F3A`, `accent-brand: #2563EB`, `success: #10B981`, `warning: #F59E0B`, `error: #EF4444`) are uniform across all 16 exports.

