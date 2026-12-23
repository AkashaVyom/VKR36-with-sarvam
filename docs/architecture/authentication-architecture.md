# VKR36 — Authentication Architecture (Phase 03)

**Identity Store:** PostgreSQL `vkr36_master` (`users`, `auth_sessions`, `refresh_tokens`, `email_verification_tokens`, `password_reset_tokens`, `auth_audit_logs`, `login_attempts`)  
**Password Hashing:** Argon2id (`argon2-cffi`, 32 MiB, `time_cost=2`, `parallelism=2`, 12–128 char policy)  
**Access Tokens:** Short-lived signed JWT (`HS256`, 15 min) in HttpOnly cookie (`vkr36_access`)  
**Refresh Tokens:** Opaque 48-byte tokens (SHA-256 hashed in DB, 7-day family rotation) in HttpOnly cookie (`vkr36_refresh`)

## Registration & Email Verification Sequence

```mermaid
sequenceDiagram
  actor U as User
  participant FE as Next.js (/register, /verify-email)
  participant API as FastAPI (/api/v1/auth)
  participant DB as vkr36_master
  participant Mail as Resend / EmailService

  U->>FE: Submit registration (12+ char passphrase)
  FE->>API: POST /api/v1/auth/register
  API->>DB: Rate limit check + Argon2id hash + create pending_verification user + token hash
  API->>Mail: Dispatch verification link
  API-->>FE: 202 Accepted (anti-enumeration generic message)
  U->>FE: Open /verify-email?token=...
  FE->>API: POST /api/v1/auth/verify-email {token}
  API->>DB: Consume single-use token hash -> status=active
  API-->>FE: 200 OK
```

## Login & Refresh Token Rotation Sequence

```mermaid
sequenceDiagram
  actor U as User
  participant API as FastAPI (/api/v1/auth)
  participant DB as vkr36_master

  U->>API: POST /api/v1/auth/login
  API->>DB: Verify Argon2id + active status + create auth_session & refresh_token
  API-->>U: Set HttpOnly vkr36_access, vkr36_refresh & vkr36_csrf
  U->>API: POST /api/v1/auth/refresh (with X-CSRF-Token)
  API->>DB: Lock refresh_token FOR UPDATE
  alt Token unused & valid
    API->>DB: Mark old used_at, issue new refresh_token in same family
    API-->>U: Rotate cookies
  else Token already used/revoked (Reuse Detected)
    API->>DB: Revoke entire token_family_id & auth_session
    API-->>U: 401 TOKEN_REUSE
  end
```

## Password Reset & Session Revocation

```mermaid
sequenceDiagram
  actor U as User
  participant API as FastAPI (/api/v1/auth)
  participant DB as vkr36_master

  U->>API: POST /api/v1/auth/forgot-password
  API->>DB: Invalidate prior reset tokens, store 30m SHA-256 hash
  API-->>U: 200 Generic confirmation
  U->>API: POST /api/v1/auth/reset-password {token, new_password}
  API->>DB: Consume token, update Argon2id hash, revoke all auth_sessions
  API-->>U: 200 OK (user must re-login)
```

