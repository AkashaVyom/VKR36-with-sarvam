# VKR36 — Token Security Policy

- **JWT Access Tokens:** Signed with `HS256` (`AUTH_JWT_SECRET`, >= 32 chars in production), `15` min lifetime, validating `sub`, `sid`, `iss`, `aud`, `iat`, `exp`, `jti`, `token_type="access"`.
- **Opaque Tokens (Refresh / Email Verification / Password Reset):** Generated with `secrets.token_urlsafe`, stored strictly as SHA-256 hex digests (`token_hash`).
- **Key Rotation:** Updating `AUTH_JWT_SECRET` invalidates prior access tokens; refresh tokens continue rotating safely via DB hashes.

