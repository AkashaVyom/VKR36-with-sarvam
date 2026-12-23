# Contributing to VKR36

Thank you for contributing to VKR36 at **AkashaVyom Labs**.

## Mandatory Rules

Before writing any code, creating pull requests, or proposing changes, read and follow:
- [AGENTS.md](AGENTS.md) — Engineering rules, approved tech stack, security, budget, and hardware constraints.
- [DEVELOPMENT_TRACKER.md](docs/development/DEVELOPMENT_TRACKER.md) — Current phase scope and status.

## Development Workflow

1. **Phase-Wise Scope:** Work only on tasks approved for the current phase. Do not implement future-phase business features prematurely.
2. **Architecture Lock:** Do not alter the approved stack (Next.js, FastAPI modular monolith, PostgreSQL master + DB-per-tenant, LangGraph/LangChain, custom FastMCP, ChromaDB/Sentence Transformers/RapidFuzz, Sarvam Voice Agents APIs, Pandas/NumPy/Recharts) without explicit approval.
3. **Tests Required:** Every implemented module must include automated tests (`backend/tests/` and/or `tests/`).
4. **No Secrets:** Never commit `.env` files, API keys, passwords, or tokens. Update `.env.example` when new variables are introduced.
5. **Documentation:** Update relevant files in `docs/` and record notable changes in [CHANGELOG.md](CHANGELOG.md).

