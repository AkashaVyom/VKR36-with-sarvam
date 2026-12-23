# VKR36

**Multi-tenant Agentic AI-Powered Distribution Management Platform**  
*Built by AkashaVyom Labs for Pesticide, Aquaculture, and Kirana/FMCG Distributors.*

> **Project Status:** Phase 04 — Multi-tenancy, Business Onboarding & Super Admin Completed (Awaiting Approval for Phase 05).  
> Product/inventory/order/billing/ledger transactions, LangGraph/FastMCP, and Sarvam voice calling begin in future phases.

---

## Overview

VKR36 is designed as a modular monolith platform supporting strict multi-tenant isolation (central master PostgreSQL database + dedicated database per business tenant), agentic AI workflows with human-in-the-loop (HITL) approvals, semantic & fuzzy product matching, and voice-enabled order/collection workflows.

## Approved Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js, TypeScript, Tailwind CSS, shadcn/ui, Recharts |
| **Backend** | Python, FastAPI, SQLAlchemy, Alembic (Modular Monolith) |
| **Database** | PostgreSQL (Central Master DB + Database-per-Tenant) |
| **Agentic AI** | LangGraph, LangChain |
| **Tool Integration** | Custom FastMCP |
| **Knowledge & Matching** | ChromaDB, Sentence Transformers, RapidFuzz |
| **Voice Calling** | Sarvam Voice Agents APIs (inbound & outbound; no Sarvam MCP required) |
| **Analytics** | Pandas, NumPy, Recharts |

## Repository Structure

```text
VKR36/
├── .agents/rules/              # Antigravity workspace rules
├── .github/workflows/          # CI/CD workflow definitions (placeholder)
├── backend/
│   ├── app/                    # Modular monolith domain & engine modules
│   ├── migrations/             # Alembic migrations (master/ and tenant/)
│   └── tests/                  # Backend automated test suites
├── docs/                       # Architecture, API, DB, security, AI, and phase docs
├── frontend/                   # Next.js + TypeScript + Tailwind + shadcn/ui app
├── infrastructure/             # Deployment & infra configs (placeholder)
├── scripts/                    # Developer & operational scripts
├── tests/                      # Cross-system / E2E tests
├── AGENTS.md                   # Engineering rules & architecture constitution
├── .env.example                # Environment variable template (no real secrets)
├── docker-compose.yml          # Local dev stack skeleton (i3 / 8 GB RAM tuned)
└── README.md
```

## Engineering & Governance Highlights

- **Strict Tenant Isolation:** Separate PostgreSQL database per tenant; zero cross-tenant data leakage.
- **Safe AI Execution:** No unrestricted LLM access to databases; human approval required for sensitive transactions.
- **Resource & Budget Discipline:** Tuned for an Intel Core i3 / 8 GB RAM laptop; INR 300 max initial cash budget; no unapproved purchases.
- **Phase-Wise Delivery:** Tracked in [DEVELOPMENT_TRACKER.md](docs/development/DEVELOPMENT_TRACKER.md).

See [AGENTS.md](AGENTS.md) for the complete mandatory engineering rules.

