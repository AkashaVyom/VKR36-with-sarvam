# VKR36 — Phase 01 Implementation Plan

**Phase:** Phase 01 — Master Frontend Implementation  
**Organization:** AkashaVyom Labs  
**Target Hardware:** Intel Core i3 Laptop, 8 GB RAM  
**Budget:** INR 0 (no paid services, no deployments)

---

## Sequential Milestones

1. **Milestone 01-A — Design Audit (Current):** Inspect all 16 Stitch `code.html` exports, document missing assets, extract design tokens, map all routes and components, and prepare integration & implementation plans.
2. **Milestone 01-B — Frontend Foundation:** Initialize Next.js (App Router, TypeScript strict), Tailwind CSS, shadcn/ui-compatible primitives, Lucide icons, Recharts, React Hook Form + Zod, lightweight localization (`en`, `te`, `hi`), light/dark theme provider, industry configuration (`agro`, `aqua`, `retail`), API client skeleton (`/api/v1`), demo-data isolation banner/policy, 6 application layouts, and reusable component library.
3. **Milestone 01-C — Public & Auth Interfaces:** Implement UI-002 (`/`), UI-003 (`/solutions/agro|aqua|retail`), UI-004 (`/ai-calling`), UI-005 (`/login`), UI-006 (`/register`), UI-007 (`/onboarding`), UI-008 (`/workspaces`), and auth supporting pages (`/forgot-password`, `/reset-password`, `/verify-email`).
4. **Milestone 01-D — Business Interfaces:** Implement UI-001 (`/workspace/[workspaceId]/dashboard`), UI-009 (`/platform/dashboard`), UI-010 (Products & Inventory + sub-routes), UI-011 (Orders & Billing + sub-routes), UI-012 (Credit Ledger + sub-routes), and workspace supporting screens (`/customers`, `/suppliers`, `/purchases`, `/employees`, `/notifications`, `/settings`, `/profile`).
5. **Milestone 01-E — AI, Calling, Customer & Analytics:** Implement UI-013 (AI Command Centre + sub-routes), UI-014 (Sarvam Calling Centre + sub-routes), UI-015 (Customer Portal + sub-routes), UI-016 (Business Analytics), and system error pages (`/access-denied`, `/service-unavailable`, `not-found`).
6. **Milestone 01-F — Quality Assurance:** Run `tsc --noEmit`, `eslint`, `next build`, Playwright smoke tests (desktop/mobile, light/dark, EN/TE/HI, form validation, navigation), and publish test & completion reports.

