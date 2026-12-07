# Conversational Data Analyst

Ask natural-language questions about banking onboarding and transaction data in a
chat interface and get back a textual summary, table, KPI cards, or a chart.

## Setup

Requires Node.js 20+.

```bash
# Backend
cd backend
npm install
cp .env.example .env
npm run dev        # auto-creates and seeds backend/data/app.db on first run, serves http://localhost:4000

# Frontend (separate terminal)
cd frontend
npm install
cp .env.example .env   # optional — defaults to http://localhost:4000/api
npm run dev             # serves http://localhost:5173
```

Open `http://localhost:5173` and try one of the suggested questions, or:

- "Show monthly onboarding applications by customer segment"
- "Which branches have the highest rejection rate?"
- "Compare retail and SME onboarding volumes"
- "Show the top five customers by transaction value"

Run the backend test suite with `cd backend && npm test`.

Run the PyRIT-based adversarial eval sweep: see [`evals/README.md`](evals/README.md).

To regenerate the seed data from scratch: `cd backend && npm run db:seed`.

## Architecture

Two independent apps:

- **`frontend/`** — React + TypeScript (Vite). A chat UI (`ChatWindow` /
  `MessageList` / `MessageInput`) sends each question to the backend and renders
  the response as one or more of: text, a data table, KPI cards, a bar chart, or
  a line chart (Recharts), each with a copy-to-clipboard affordance (text, or
  CSV for tables/charts).
- **`backend/`** — Express + TypeScript, SQLite (`better-sqlite3`). A question
  flows through:
  1. `AiProvider.classify(question)` — a rule-based (keyword/regex + scoring)
     classifier that maps the question to one of **4 whitelisted intents** plus
     structured parameters (e.g. `monthsBack`, `topN`, `segment`). It never
     produces SQL — only an intent id and typed params.
  2. The intent id is looked up in a **closed registry** (`src/intents/registry.ts`).
     An id outside the 4 known intents is rejected before any database access.
  3. The extracted params are validated with `zod` against that intent's schema.
  4. The intent's `run()` executes one fixed, hand-written, parameterized SQL
     query (`better-sqlite3` bound parameters — never string concatenation) and
     shapes the rows into a typed result payload.
  5. Every response — success or failure — goes through one structured envelope
     (`{ success, data | error, meta }`), so the frontend always has a
     predictable shape to render, including a dedicated `UNSUPPORTED_QUESTION`
     code for questions the classifier can't confidently match (returned as a
     normal `200`, not an exception).

This is the control the task asks for: **AI-generated output is never SQL**,
only a constrained selection from a small, reviewed, parameterized query set.

### Adversarial evals

`evals/` holds a PyRIT-based adversarial sweep against the live API — SQL
injection, prompt-injection framing, intent-confusion, oversized/encoded
input, and more — scored against the safety invariants above, plus a
secondary, non-security signal on classifier misclassification. See
[`evals/README.md`](evals/README.md). It runs against two **eval-only**
routes (`POST /api/internal/classify`, `GET /api/internal/stats`) gated
behind `EVAL_MODE` (default `false`) — these must never be enabled in a
deployed environment, since they expose classifier internals and DB row
counts with no auth. A small FastAPI web UI (`cd evals && uvicorn webapp:app
--reload`) streams the same sweep live in the browser with a final rendered
report, as an alternative to the CLI (`python run_eval.py`).

### Data

Two logically distinct, related datasets, seeded deterministically on first run:

- `branches`, `customers` — reference/reference data.
- `onboarding_applications` — one row per application, with `segment`
  (retail/SME), `branch_id`, `status` (approved/rejected/pending), and
  `submitted_at`.
- `transactions` — one row per transaction, with `customer_id`, `amount`,
  `transacted_at`, `channel`.

Seed volumes: 8 branches, 80 customers, 600 onboarding applications over the
last 12 months (with an upward trend and per-branch-skewed rejection rates so
rankings aren't flat), 500 transactions with skewed amounts.

## Assumptions

- Data is synthetic and illustrative, not real banking data.
- The "AI" step is a deterministic rule-based mock, as explicitly allowed by
  the brief, standing in for an LLM call — built behind an `AiProvider`
  interface so a real LLM can be substituted without touching the rest of the
  pipeline (see Productionisation).
- Single-user, local-only — no authentication.
- SQLite is used for zero-setup local running, not for production scale.

## Completed functionality

- Chat UI accepting free-text questions.
- 4 supported question types, each rendered with the most appropriate
  visualization(s): monthly onboarding by segment (line chart + table), branch
  rejection rates (bar chart + table), retail vs SME volume (KPI cards + bar
  chart), top customers by transaction value (table + bar chart, with optional
  segment filtering).
- Copy-to-clipboard for text answers, table/chart data (as CSV), and KPI values.
- Graceful handling of unmatched questions, empty/overlong input, and network
  or server errors — all rendered as a chat bubble, never a crash.
- Backend unit tests covering intent classification and SQL-safety guarantees.
- A PyRIT-based adversarial eval sweep (`evals/`) covering SQL injection,
  prompt-injection framing, intent confusion, oversized/encoded input, and
  classifier robustness — see Adversarial evals above.

## Known limitations

- Only 4 fixed question types are supported — this is not open-ended
  text-to-SQL. An unrecognized phrasing returns a friendly "unsupported"
  message rather than attempting a best-effort query.
- The rule-based classifier can misclassify unusual phrasings it wasn't tuned
  against.
- No authentication, multi-tenancy, or rate limiting.
- No pagination — result sets are small (seed data is modest), so this hasn't
  mattered yet, but it would for larger datasets.
- No automated frontend tests (by design/scope — see Build Plan).

## How this would be productionised

- Swap `MockRuleBasedAiProvider` for a real LLM-backed implementation of the
  same `AiProvider` interface (e.g. Claude with structured/tool-use output
  constrained to the same closed intent set) — no other code changes needed,
  and the same validation/whitelist guarantees still apply to its output.
- Migrate SQLite → PostgreSQL (swap the `better-sqlite3` connection and adjust
  the handful of `strftime`/`date()` calls; the intent registry shape is
  unchanged).
- Add authentication/authorization and per-user rate limiting.
- Structured logging and observability (request IDs, APM).
- Cache common intent results (short-TTL, keyed by intent + params).
- Paginate/virtualize large result sets.
- CI running lint, typecheck, and tests on every PR.

## AI tooling disclosure

This project was built with Claude Code as a pair-programming assistant:
architecture, schema, the intent-router/whitelist safety design, and the
overall module breakdown were decided interactively (choices confirmed:
rule-based mock classifier, SQLite, Recharts, separate frontend/backend
folders, backend-only test scope); Claude Code then generated the
implementation from that agreed design, which was reviewed and smoke-tested
end-to-end (including a SQL-injection-style probe) before being accepted.
