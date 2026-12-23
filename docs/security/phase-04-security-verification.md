# VKR36 — Phase 04 Security Verification Report

**Phase:** 04 — Multi-tenancy, Business Onboarding & Super Admin  
**Budget Spent:** INR 0

---

## 1. Access Control & Isolation Controls Verified

1. **Tenant Isolation & Fail-Closed Resolution:**
   - Dedicated PostgreSQL database and restricted role per business (`vkr36_tenant_<code >` / `vkr36_u_<code >`).
   - `PUBLIC` `CONNECT` privileges revoked on every newly provisioned tenant database.
   - `TenantConnectionManager` disposes cached engines immediately when a tenant is suspended or archived (`transition_tenant_status`).
2. **Onboarding & Draft Security:**
   - Only active, email-verified authenticated users can create or submit onboarding drafts (`get_current_principal`).
   - Draft ownership is enforced on every `GET`/`PATCH`/`validate`/`submit` request; optimistic locking (`version`) prevents stale concurrent overwrites (`409 Conflict`).
   - `MAX_PROVISIONED_TENANTS` capacity guard fails safely (`503 Service Unavailable`) while preserving the user's draft.
3. **Employee & Membership Anti-Escalation:**
   - Employee invitations are restricted to `EMPLOYEE_ASSIGNABLE_ROLES` (`business_admin`, `manager`, `accountant`, `employee`). `business_owner` and `platform_super_admin` cannot be assigned via invitations.
   - Invitation tokens are stored as SHA-256 hashes only; acceptance verifies `user.email == invitation.invitee_email`.
   - Users cannot modify or suspend their own workspace membership (`403 Forbidden`), and the last active `business_owner` cannot be demoted, suspended, or removed (`409 Conflict`).
4. **Platform Super Admin Separation:**
   - All `/api/v1/platform/*` endpoints enforce `require_platform_permission("platform.*")` (`403 Forbidden` for non-platform users).
   - No tenant database credentials or DSNs are ever returned by APIs or stored in plaintext in `vkr36_master`.

---

## 2. Dependency & Vulnerability Status

- **Backend (`pip check`):** Verified clean dependency graph (no broken requirements).
- **Frontend (`npm audit --omit=dev`):** Raw exit code `1` — `3` reported advisories (`1` moderate, `2` high): `postcss <=8.5.22` (via `next@15.5.29`, upgrade requires breaking `next@16.5.1`) and `zod <4.6.6` (upgrade requires breaking `zod@4.6.7`). Logged in [technical-debt-register.md](file:///d:/Downloads/VKR36/docs/security/technical-debt-register.md) — **not** auto-fixed with `--force`.
- **Live Email Delivery:** `EMAIL_ENABLED=false` (awaiting Resend API key & verified sender domain).

