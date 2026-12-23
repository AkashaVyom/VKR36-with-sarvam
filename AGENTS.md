---
description: VKR36 Engineering Rules, Approved Architecture, and Delivery Standards (AkashaVyom Labs)
---

# VKR36 — Engineering Rules & Architecture Constitution

**Organization:** AkashaVyom Labs  
**Platform:** VKR36 — Multi-tenant Agentic AI-powered distribution management platform for pesticide, aquaculture, and Kirana/FMCG distributors.  
**Status:** Phase 00 (Foundation Initialized)

All contributors and AI coding agents operating in this repository MUST strictly adhere to every rule below.

---

## 1. Approved Technology Stack (Mandatory)

Do **not** substitute, add, or remove core technologies without explicit written approval.

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, and `shadcn/ui`.
- **Backend:** Python, FastAPI, SQLAlchemy, and Alembic.
- **Database:** PostgreSQL with a **central master database** and a **separate dedicated database for every business tenant** (database-per-tenant isolation).
- **Agentic AI:** LangGraph and LangChain.
- **Tool Integration:** Custom FastMCP server for business tool integration.
- **Knowledge Retrieval & Product Matching:** ChromaDB, Sentence Transformers, and RapidFuzz.
- **Voice Calling:** Sarvam Voice Agents APIs for inbound and outbound calling.
  - **Constraint:** Do **not** require Sarvam MCP integration with Antigravity.
- **Analytics & Visualization:** Pandas and NumPy (backend) + Recharts (frontend).

---

## 2. Architecture & Modularity

- **Modular Monolith:** Build the backend as a modular monolith (`backend/app/<module>/`). Keep module boundaries clean (routers, schemas, services, models) without premature microservices splitting.
- **No Unapproved Architecture Changes:** Do **not** change the approved architecture (stack, database topology, modular monolith pattern, AI/MCP/Voice boundaries) without explicit permission.
- **Phase-Wise Development:** Follow strict phase-wise development. Only implement features scoped to the currently approved phase. Update `docs/development/DEVELOPMENT_TRACKER.md` as phases progress.

---

## 3. Security, Tenancy & AI Governance

- **Authentication & Authorization:** Implement JWT authentication and role-based access control (RBAC) across all protected endpoints.
- **Strict Tenant Isolation:** Enforce strict tenant isolation at the connection, session, query, vector-store, and cache layers. No tenant may ever read, infer, or mutate another tenant's data.
- **Restricted AI Database Access:** Never allow unrestricted AI access to databases (no raw SQL generation/execution by LLMs against production/tenant DBs). AI agents must interact exclusively through vetted FastMCP tools and validated service methods.
- **Human-in-the-Loop (HITL) Approval:** Require explicit human approval for sensitive AI transactions (e.g., credit limit overrides, bulk order confirmations, ledger adjustments, invoice finalization, outbound bulk calls, or irreversible state changes).
- **Zero Hardcoded Secrets:** Never hardcode API keys, database passwords, JWT secrets, or third-party credentials in source code, tests, or documentation. Use `.env` (git-ignored) and document required keys in `.env.example`.

---

## 4. Budget, Cost & Hardware Constraints

- **Initial Cash Budget:** Maintain a maximum initial cash budget of **INR 300**.
- **No Unapproved Purchases:** Do **not** purchase paid services, cloud instances, API credits, or SaaS subscriptions without explicit user approval. Prefer free tiers, local open-source models/tools, and mockable adapters during development.
- **Hardware Optimization (i3 / 8 GB RAM):** Optimize local development, Docker Compose services, Python workers, and Next.js dev builds for an **Intel Core i3 laptop with 8 GB RAM**:
  - Keep container memory footprints lean; avoid running heavy optional services simultaneously unless needed.
  - Prefer lightweight embedding models in Sentence Transformers and bounded batch sizes.
  - Avoid unnecessary background daemons or bloated dependency trees.

---

## 5. Quality, Testing & Documentation Standards

- **Automated Tests:** Write automated tests (`pytest` for backend, unit/integration/E2E tests for frontend & cross-system) for **every** implemented module before marking it complete.
- **Professional Documentation:** Maintain clear, up-to-date project documentation under `docs/` (`requirements/`, `architecture/`, `api/`, `database/`, `security/`, `ai/`, `testing/`, `development/`).
- **Placeholder Discipline:** Clearly label unfinished configurations and placeholder files; never silently stub security checks or pretend unimplemented features work.

