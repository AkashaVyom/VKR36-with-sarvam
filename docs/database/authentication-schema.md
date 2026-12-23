# VKR36 — Authentication Database Schema (`vkr36_master`)

Implemented in Alembic revision `0002_master_auth_rbac` extending `0001_master_foundation`.

```mermaid
erDiagram
  users ||--o{ auth_sessions : owns
  users ||--o{ email_verification_tokens : verifies
  users ||--o{ password_reset_tokens : recovers
  users ||--o{ user_platform_roles : holds
  users ||--o{ tenant_memberships : belongs_to
  auth_sessions ||--o{ refresh_tokens : rotates
  platform_roles ||--o{ user_platform_roles : grants
  platform_roles ||--o{ platform_role_permissions : maps
  permissions ||--o{ platform_role_permissions : included_in
  tenants ||--o{ tenant_memberships : scopes
```

- All verification, password-reset, and refresh tokens are stored strictly as SHA-256 hex digests (`token_hash`).
- `auth_audit_logs` records security events without raw tokens or passwords.
- `login_attempts` provides PostgreSQL-backed multi-process rate limiting.

