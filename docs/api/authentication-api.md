# VKR36 — Authentication API Reference (`/api/v1`)

| Method | Endpoint | Auth Required | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register pending identity (`202`, anti-enumeration) |
| `POST` | `/api/v1/auth/verify-email` | Public | Consume single-use verification token (`POST` only) |
| `POST` | `/api/v1/auth/resend-verification` | Public | Resend verification with rate limit |
| `POST` | `/api/v1/auth/login` | Public | Authenticate & issue HttpOnly cookies + CSRF |
| `POST` | `/api/v1/auth/refresh` | Refresh Cookie + CSRF | Rotate refresh token & detect reuse |
| `POST` | `/api/v1/auth/logout` | Authenticated + CSRF | Revoke current session & clear cookies |
| `POST` | `/api/v1/auth/logout-all` | Authenticated + CSRF | Revoke all user sessions |
| `GET` | `/api/v1/auth/me` | Authenticated | Return safe user identity & platform roles |
| `POST` | `/api/v1/auth/forgot-password` | Public | Request 30-min reset token (generic response) |
| `POST` | `/api/v1/auth/reset-password` | Public | Reset password & revoke all sessions |
| `POST` | `/api/v1/auth/change-password` | Authenticated + CSRF | Verify current password & update |
| `GET` | `/api/v1/auth/sessions` | Authenticated | List user's active sessions |
| `DELETE` | `/api/v1/auth/sessions/{sessionId}` | Authenticated + CSRF | Revoke a specific session |
| `GET` | `/api/v1/auth/workspaces` | Authenticated | List authorized tenant memberships |
| `POST` | `/api/v1/auth/select-workspace` | Authenticated + CSRF | Bind active workspace & return permissions |
| `GET` | `/api/v1/auth/workspace-context` | Authenticated | Retrieve current active workspace context |

