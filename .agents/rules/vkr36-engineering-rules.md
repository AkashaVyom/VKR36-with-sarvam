---
description: Always-on workspace rules for VKR36 at AkashaVyom Labs.
trigger: always_on
---

# VKR36 Workspace Rules

1. Follow `AGENTS.md` in the repository root as the authoritative engineering constitution.
2. Stack: Next.js + TypeScript + Tailwind CSS + shadcn/ui (frontend); Python + FastAPI + SQLAlchemy + Alembic (backend); PostgreSQL (master DB + DB-per-tenant); LangGraph + LangChain; custom FastMCP; ChromaDB + Sentence Transformers + RapidFuzz; Sarvam Voice Agents APIs (do NOT require Sarvam MCP with Antigravity); Pandas + NumPy + Recharts.
3. Architecture: Modular monolith only. Strict phase-wise development. Never change approved architecture without permission.
4. Security: JWT + RBAC, strict tenant isolation, no unrestricted AI DB access, human approval required for sensitive AI transactions, never hardcode credentials.
5. Budget & Hardware: Max initial cash budget INR 300; no purchases without explicit approval; optimize for i3 laptop with 8 GB RAM.
6. Quality: Automated tests for every implemented module; maintain professional documentation in `docs/`.

