# Security Policy — VKR36

**Organization:** AkashaVyom Labs

## Core Security Principles

1. **Strict Tenant Isolation:** Every business tenant operates on an isolated PostgreSQL database, isolated vector-store namespaces, and tenant-scoped JWT claims.
2. **Authentication & Authorization:** All protected endpoints require valid JWT authentication and role-based access control (RBAC).
3. **AI & MCP Guardrails:**
   - AI agents (LangGraph/LangChain) never receive unrestricted or direct SQL access to master or tenant databases.
   - All business mutations occur through vetted FastMCP tools and validated backend services.
   - Sensitive AI transactions require explicit human-in-the-loop (HITL) approval.
4. **Credential Hygiene:**
   - Never hardcode API keys, database credentials, or JWT secrets.
   - `.env` and key material are excluded via `.gitignore`.

## Reporting a Vulnerability

Do not open public issues for security vulnerabilities. Report suspected security issues internally to the AkashaVyom Labs engineering lead with reproduction steps and affected module details.

