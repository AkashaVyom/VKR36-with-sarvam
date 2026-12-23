# VKR36 — Phase 04 API Reference

**Base Prefix:** `/api/v1`  
**Envelope:** `{ "success": true|false, "data"|"error": ..., "request_id": "..." }`  
**Auth:** HttpOnly JWT cookie + `X-CSRF-Token` double-submit header for state-changing requests.

---

## 1. Business Onboarding (`/api/v1/onboarding`)

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/onboarding/drafts` | Verified User | Create persistent onboarding draft |
| `GET` | `/onboarding/drafts` | Verified User | List own onboarding drafts |
| `GET` | `/onboarding/drafts/{draft_id}` | Owner Only | Retrieve own draft |
| `PATCH` | `/onboarding/drafts/{draft_id}` | Owner Only | Update stage/payload with optimistic `version` check |
| `POST` | `/onboarding/drafts/{draft_id}/validate` | Owner Only | Validate all 4 stages before submission |
| `POST` | `/onboarding/drafts/{draft_id}/submit` | Owner Only | Submit draft, check capacity, queue & execute provisioning |
| `GET` | `/onboarding/jobs/{job_id}` | Owner Only | Poll live provisioning job progress & stage events |

---

## 2. Employees & Invitations

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| `GET` | `/tenants/{tenant_code}/employees` | `employees.read` | List workspace members |
| `GET` | `/tenants/{tenant_code}/invitations` | `employees.read` | List workspace invitations |
| `POST` | `/tenants/{tenant_code}/invitations` | `employees.manage` | Create employee invitation (`business_admin`, `manager`, `accountant`, `employee`) |
| `POST` | `/tenants/{tenant_code}/invitations/{id}/resend` | `employees.manage` | Rotate token & resend invitation |
| `DELETE` | `/tenants/{tenant_code}/invitations/{id}` | `employees.manage` | Revoke pending invitation |
| `POST` | `/invitations/accept` | Verified User | Accept invitation matching user email |
| `PATCH` | `/tenants/{tenant_code}/employees/{id}/role` | `employees.manage` | Update member role (protects last owner, blocks self-escalation) |
| `POST` | `/tenants/{tenant_code}/employees/{id}/suspend` | `employees.manage` | Suspend member |
| `POST` | `/tenants/{tenant_code}/employees/{id}/reactivate` | `employees.manage` | Reactivate member |
| `DELETE` | `/tenants/{tenant_code}/employees/{id}` | `employees.manage` | Revoke membership |

---

## 3. Tenant Workspace & Industry Registry

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| `GET` | `/industries` | Public | List AGRO, AQUA, RETAIL definitions |
| `GET` | `/tenants/{tenant_code}/profile` | `business.profile.read` | Workspace profile + industry config |
| `PATCH` | `/tenants/{tenant_code}/settings` | `business.settings.manage` | Update workspace display name |
| `GET` | `/tenants/{tenant_code}/features` | `business.profile.read` | Effective feature flags |

---

## 4. Platform Super Admin (`/api/v1/platform`)

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| `GET` | `/platform/overview` | `platform.tenants.read` | Live tenant/user/job/capacity counts |
| `GET` | `/platform/health` | `platform.tenants.read` | Master DB & engine cache health |
| `GET` | `/platform/usage` | `platform.tenants.read` | Measured PostgreSQL database sizes |
| `GET` | `/platform/audit` | `platform.audit.read` | Platform audit logs |
| `GET` | `/platform/tenants` | `platform.tenants.read` | List all tenants |
| `GET` | `/platform/tenants/{tenant_id}` | `platform.tenants.read` | Tenant detail, lifecycle, jobs, flags |
| `POST` | `/platform/tenants/{tenant_id}/suspend` | `platform.tenants.manage` | Suspend tenant & evict DB engine |
| `POST` | `/platform/tenants/{tenant_id}/reactivate` | `platform.tenants.manage` | Reactivate suspended tenant |
| `POST` | `/platform/tenants/{tenant_id}/archive` | `platform.tenants.manage` | Archive tenant permanently |
| `GET` | `/platform/provisioning/jobs` | `platform.provisioning.manage` | List provisioning jobs |
| `POST` | `/platform/provisioning/jobs/{job_id}/retry` | `platform.provisioning.manage` | Retry failed provisioning job |
| `GET` | `/platform/users` | `platform.users.read` | Central user directory |
| `POST` | `/platform/users/{user_id}/suspend` | `platform.users.manage` | Suspend user & revoke sessions |
| `POST` | `/platform/users/{user_id}/reactivate` | `platform.users.manage` | Reactivate user |
| `GET` | `/platform/migrations` | `platform.settings.manage` | Tenant schema versions & migration runs |
| `POST` | `/platform/migrations/{tenant_id}/upgrade` | `platform.settings.manage` | Run tenant Alembic upgrade to `head` |
| `GET` | `/platform/industries` | `platform.tenants.read` | Industry definitions |
| `GET` | `/platform/feature-flags` | `platform.settings.manage` | Global feature flags |
| `PATCH` | `/platform/feature-flags/{flag_key}` | `platform.settings.manage` | Toggle global feature flag |
| `PUT` | `/platform/tenants/{tenant_id}/feature-flags/{flag_key}` | `platform.settings.manage` | Set tenant feature override |

