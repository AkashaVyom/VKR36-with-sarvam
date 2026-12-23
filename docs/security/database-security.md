# VKR36 — Database Security Policy (Phase 02)

1. **Least-Privilege Roles:** Each tenant receives a dedicated PostgreSQL role (`vkr36_u_<tenant_code>`) owning only its own database.
2. **PUBLIC Revocation:** `REVOKE ALL ON DATABASE <db> FROM PUBLIC` is enforced during provisioning.
3. **Credential Hygiene:** Master DB stores `credential_ref` only (never plaintext passwords).
4. **Separated Provisioning Credentials:** `PROVISIONING_DATABASE_URL` is isolated from normal runtime queries.
5. **Safe Identifiers & Parameterized SQL:** All SQL identifiers pass `SAFE_DB_IDENTIFIER_PATTERN` (`^[a-z][a-z0-9_]{2,48}$`) and use `psycopg.sql.Identifier`.
6. **Log Redaction:** `redact_secrets()` strips DSN passwords and bearer tokens before emitting JSON logs.

