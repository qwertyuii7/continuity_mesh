# ContinuityMesh

> **Infrastructure incidents. Investigated together.**

ContinuityMesh is a developer-first infrastructure incident investigation and recovery-coordination platform inspired by GitHub Issues, Pull Requests, and Actions.

Instead of another noisy monitoring dashboard, ContinuityMesh turns scattered infrastructure signals into a **stateful, evidence-backed, human-approved engineering workflow**:

`Incident` → `Evidence` → `Multi-Agent Investigation` → `Root Cause` → `Recovery Diff` → `Policy Gate` → `Human Approval` → `Simulator Execution` → `Deterministic Verification` → `Audit Trail`

> **Simulator & Security Disclaimer:** ContinuityMesh v0.1 is a controlled demonstration MVP. All services, telemetry, and recovery actions execute exclusively in a local deterministic simulator (`is_simulated=true`). Do **not** connect production infrastructure, live cloud credentials, or real customer data.

---

## Key Capabilities

- **GitHub-Inspired Developer Workspace:** Dark-charcoal UI (`#0D1117` canvas, `#161B22` surfaces, `1px` borders, monospace IDs/diffs/metrics) with GitHub Issues-style incident triage, Pull Request-style configuration diff review, Actions-like agent run traces, and `Ctrl/Cmd+K` command palette.
- **Stateful LangGraph Orchestration:** Typed `IncidentWorkflowState` with persistent SQLite checkpointing (`AsyncSqliteSaver`), parallel specialist investigators (`database`, `application`, `dependencies`), and a real `interrupt()` / `Command(resume=...)` human-in-the-loop approval gate.
- **Evidence-First Reasoning:** Every material finding and root-cause hypothesis is validated server-side against persisted `incident_evidence` UUIDs. Unknown or cross-tenant evidence IDs are rejected.
- **Deterministic Policy Engine & Plan Hashing:** Recovery proposals are hashed canonically (`SHA-256` `plan_hash`) and checked against an allowlist (`SIMULATOR_SET_RETRY_POLICY` only). Modifying a plan invalidates prior approvals; shell, SQL, URLs, scripts, and non-simulated environments are blocked.
- **Deterministic Verification & Bounded Re-Investigation:** Post-execution recovery is verified against actual updated telemetry thresholds (never LLM self-attestation). Partial recovery triggers bounded re-investigation (max 2 cycles).
- **Tamper-Evident Audit Trail:** All lifecycle transitions, approvals, and executions are recorded in a SHA-256 hash-chained `audit_events` log with on-demand chain verification.
- **Zero-Blocker Demo Mode:** Works out-of-the-box with `DEMO REASONING MODE` when `GEMINI_API_KEY` is unset, or uses Google Gemini structured output when configured.

---

## Architecture

```mermaid
flowchart LR
  UI["React 19 + Vite + TypeScript UI"] -->|HTTPS / JSON / SSE| API["FastAPI Modular Monolith"]
  API --> Sim["Deterministic Simulator & Policy Engine"]
  API --> LG["LangGraph Workflow (Persistent Checkpointer)"]
  LG -->|Read-Only Tools| DB[("PostgreSQL / SQLite")]
  LG --> LLM["LLMProvider (Gemini / Demo Reasoning Fallback)"]
  Sim --> DB
  API --> Audit["SHA-256 Hash-Chained Audit Log"]
```

### LangGraph Workflow Lifecycle

```mermaid
stateDiagram-v2
  [*] --> load_incident_context
  load_incident_context --> triage_incident
  triage_incident --> investigate_database
  triage_incident --> investigate_application
  triage_incident --> investigate_dependencies
  investigate_database --> synthesize_root_causes
  investigate_application --> synthesize_root_causes
  investigate_dependencies --> synthesize_root_causes
  synthesize_root_causes --> plan_recovery
  plan_recovery --> wait_for_human_approval: Policy Passed
  wait_for_human_approval --> execute_simulator_action: Approved (Matching plan_hash)
  wait_for_human_approval --> [*]: Rejected (No Execution)
  execute_simulator_action --> verify_recovery
  verify_recovery --> [*]: Verified (Incident Resolved)
  verify_recovery --> triage_incident: Failed (Bounded <= 2 cycles)
```

---

## Implemented vs. Simulated vs. Planned

| Capability | Status | Implementation Notes |
|---|---|---|
| Workspace shell, dark/light tokens, `Ctrl/Cmd+K` palette | **Real** | React 19 + Vite 6 + TypeScript (strict) + Tailwind CSS v4 + Radix UI |
| Auth, demo session, org-scoped RBAC, SHA-256 audit chain | **Real** | FastAPI + signed `HttpOnly` cookie/bearer auth + `organization_id` scoping |
| LangGraph multi-agent orchestration & `interrupt()` resume | **Real** | Parallel investigators, `AsyncSqliteSaver` persistent checkpoints |
| Deterministic policy engine & canonical `plan_hash` | **Real** | Allowlist (`SIMULATOR_SET_RETRY_POLICY`), schema validation, env guard |
| Authenticated SSE workflow streaming | **Real** | `/api/v1/workflows/{id}/events` with reconnect & DB state sync |
| LLM reasoning | **Real / Fallback** | Optional Gemini structured JSON; deterministic `DEMO REASONING MODE` fallback |
| Infrastructure services, telemetry & recovery execution | **Simulated** | `checkout-api`, `orders-db`, `payments-adapter`, `notification-worker` in `storefront-platform` |
| Confidential Compute / TEE remote attestation | **Planned** | `ConfidentialAnalysisProvider` protocol defined; UI displays `CONFIDENTIAL COMPUTE — PLANNED` |

---

## Tech Stack

- **Frontend (`apps/web`):** React 19, Vite 6, TypeScript (strict mode), Tailwind CSS v4, React Router v7, TanStack Query v5, Radix UI, Lucide React, Vitest + React Testing Library
- **Backend (`apps/api`):** Python 3.12+, FastAPI, Pydantic v2, SQLAlchemy 2.x (async), Alembic, LangGraph, `langgraph-checkpoint-sqlite`, Google GenAI SDK (`google-genai`), pytest
- **Database:** PostgreSQL 16 (via `docker-compose.yml`) or local SQLite (`sqlite+aiosqlite`) fallback

---

## Quick Start

### 1. Environment Setup

Copy `.env.example` to `apps/api/.env`. Local SQLite is configured by default; switch `DATABASE_URL` to `postgresql+asyncpg://continuitymesh:continuitymesh@localhost:5432/continuitymesh` when running PostgreSQL via Docker Compose:

```powershell
docker compose up -d db
```

Optional Gemini configuration in `apps/api/.env`:
```dotenv
GEMINI_API_KEY=your-key-here
GEMINI_MODEL=gemini-2.5-flash
LLM_MODE=auto
```

### 2. Backend (`apps/api`)

```powershell
cd apps/api
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m app.seed_demo
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 3. Frontend (`apps/web`)

```powershell
cd apps/web
npm install
npm run dev
```

Open [http://localhost:5173/login](http://localhost:5173/login).

---

## Deploying to Vercel

1. **Frontend (Vercel):**
   - Import `qwertyuii7/continuity_mesh` in Vercel.
   - Root `vercel.json` (and `apps/web/vercel.json`) automatically configures the Vite build (`apps/web/dist`) and SPA rewrites.
   - Set environment variable `VITE_API_BASE_URL` to your deployed FastAPI URL (e.g. `https://continuitymesh-api.onrender.com`).
2. **Backend (`apps/api`):**
   - Deploy `apps/api/Dockerfile` to Render, Railway, or Fly.io with PostgreSQL (`DATABASE_URL=postgresql+asyncpg://...`).
   - Set `CORS_ORIGINS=https://your-app.vercel.app`, `SESSION_COOKIE_SECURE=true`, and a strong `SECRET_KEY`.

---

## Canonical 3-Minute Demo Sequence

1. **Enter Demo Workspace (`/login`):** Click **Continue with demo workspace** (`Alex Rivera` in `acme-ops` / `storefront-platform`).
2. **Replay Scenario (`/overview`):** Click **Replay incident scenario** to generate `checkout-api` deployment `v2.4.1` retry amplification (`fixed`, 8 attempts, 100ms delay) → `orders-db` `198/200` connections → `4,800 ms` p95 latency → `18%` payment timeouts.
3. **Investigate (`/incidents/:id`):** Click **Run investigation**. Observe Triage, parallel Database/Application/Dependency investigators, Root Cause Analyst, and Recovery Planner persist findings and pause at **Awaiting approval**. Click evidence chips to jump to the Evidence tab.
4. **PR-Style Recovery Review (`/approvals/:planId`):** Click **Review recovery**, inspect the unified configuration diff (`fixed` → `exponential`, 3 attempts, 1000ms), deterministic policy checks, and rollback config. Click **Approve plan**, then **Execute in simulator**.
5. **Verify & Audit (`/audit`):** Confirm metrics recover (`72/200` connections, `320 ms` latency, `2.0%` timeouts), the incident transitions to **Resolved**, and **Audit log** → **Verify hash chain** passes.

---

## Testing

### Backend (`pytest`)
```powershell
cd apps/api
.\.venv\Scripts\python.exe -m pytest -v
```
Includes 13 unit and integration tests covering policy allowlisting, `plan_hash` invalidation, evidence ID validation, checkpoint resume without duplicate runs, duplicate execution idempotency, rejected plan safety, non-simulated environment blocking, cross-organization isolation, audit tamper detection, and bounded re-investigation.

### Frontend (`Vitest` + TypeScript Build)
```powershell
cd apps/web
npm test
npm run build
```

---

## Repository Structure

```text
continuitymesh/
├── apps/
│   ├── api/                    # FastAPI backend, LangGraph workflow, simulator, Alembic & pytest
│   │   ├── alembic/            # Database migrations
│   │   ├── app/
│   │   │   ├── agents/         # LangGraph state/graph, prompts/, schemas, read-only tools
│   │   │   ├── api/routes/     # Auth, overview, incidents, simulator, workflows, services, recovery, audit
│   │   │   ├── core/           # Config, security/RBAC, structured errors
│   │   │   ├── integrations/   # LLMProvider (Gemini/Demo) & ConfidentialAnalysisProvider boundary
│   │   │   ├── models/         # SQLAlchemy 2.x models
│   │   │   ├── policies/       # Deterministic policy engine & canonical plan_hash
│   │   │   ├── services/       # Hash-chained audit service
│   │   │   └── simulator/      # Canonical scenario generator & allowlisted executor
│   │   └── tests/              # Unit, integration & negative security tests
│   └── web/                    # React + Vite + TypeScript frontend
│       └── src/
│           ├── components/     # AppShell, CommandPalette, DiffViewer, Badges, Feedback
│           ├── features/       # auth, overview, incidents, services, agents, approvals, audit, settings
│           └── styles/         # SRS dark/light CSS design tokens
├── docs/
│   └── implementation-status.md
├── docker-compose.yml
├── .env.example
└── README.md
```
