# Conversational Data Analyst — Build Plan

## Context

The goal is a full-stack app where a user asks natural-language banking questions in a chat
UI and gets back a textual answer, table, KPI card, or chart, backed by real SQL over seeded
relational data. AI-generated SQL must never run unrestricted — that constraint shapes the
whole backend design.

Key decisions already made with the user:
- **NL → query**: a rule-based intent router classifies the question into one of a small,
  closed set of intents + extracted params. It never emits SQL — it only picks an intent id
  and params, which are then bound into one of a handful of hand-written, pre-reviewed
  parameterized queries. This is the core safety control.
- **"AI" provider**: mocked/rule-based (keyword/regex matching + simple scoring), built behind
  an `AiProvider` interface so the README can show how a real Claude API call would slot in
  later without touching the rest of the pipeline.
- **DB**: SQLite (`better-sqlite3`), auto-migrated + seeded on first run — zero manual setup.
- **Charts**: Recharts.
- **Topology**: two independent folders, `frontend/` (React + Vite) and `backend/`
  (Express + TypeScript), talking over HTTP/JSON. No npm workspaces — simplest to `cd` into
  each and run.
- **Intents supported (exactly 4, matching the example questions)**:
  1. Monthly onboarding applications by customer segment
  2. Branches with highest rejection rate
  3. Retail vs SME onboarding volume comparison
  4. Top 5 customers by transaction value
- **Tests**: backend-only (vitest) — intent classification correctness, and a safety test
  proving unsupported/injection-like questions never reach raw SQL execution.

## Repo layout

```
Assignment_redo/
  README.md
  .gitignore
  backend/
  frontend/
```

## Backend (`backend/`)

```
src/
  index.ts / app.ts            # server bootstrap, express app assembly
  config/env.ts                 # zod-validated env config
  db/
    connection.ts                # better-sqlite3 instance
    schema.sql                   # DDL
    migrate.ts                   # creates tables if missing (auto-run on boot)
    seed.ts / runSeed.ts         # deterministic synthetic data generator
  types/ (domain.ts, api.ts, intents.ts)
  ai/
    AiProvider.ts                 # interface: classify(question) -> ClassificationResult
    MockRuleBasedAiProvider.ts    # keyword/regex/scoring implementation
    patterns/intentPatterns.ts
    paramExtraction.ts            # month/date, segment, "top N" parsing helpers
  intents/
    registry.ts                   # closed IntentId -> { paramsSchema, run(db, params), resultType }
    monthlyOnboardingBySegment.ts
    branchRejectionRate.ts
    retailVsSmeVolume.ts
    topFiveCustomersByTransactionValue.ts
  validation/schemas.ts           # zod request + per-intent param schemas
  services/askService.ts          # classify -> whitelist dispatch -> validate params -> run -> shape response
  controllers/askController.ts
  routes/ (askRoutes.ts, healthRoutes.ts)
  middleware/ (errorHandler.ts, notFound.ts)
tests/
  unit/aiProvider.classify.test.ts
  unit/sqlSafety.test.ts
  unit/intents.registry.test.ts
  fixtures/sampleQuestions.ts
```

### Database schema (SQLite, `backend/data/app.db`, gitignored)

- `branches(id, name, city, region)`
- `customers(id, name, segment CHECK IN ('retail','SME'), branch_id FK, created_at)`
- `onboarding_applications(id, customer_name, segment CHECK, branch_id FK, status CHECK IN
  ('approved','rejected','pending'), submitted_at, decided_at)`
- `transactions(id, customer_id FK, amount, transacted_at, channel CHECK IN
  ('branch','online','atm','mobile'))`
- Indexes on `submitted_at`, `branch_id`, `customer_id` for the grouped queries.

These two logically distinct datasets (customer/branch/onboarding vs. transactions) satisfy
the "at least two datasets" requirement and cover all 4 intents via `GROUP BY` queries
(month×segment counts, branch rejection-rate ratios, segment volume counts, top-5 `SUM(amount)`).

### Seed data

Deterministic seeded PRNG (no external faker dependency): 8 branches, 80 customers
(~60/40 retail/SME split), 600 onboarding applications spread over the last 12 months with
an upward trend + noise and per-branch-skewed rejection rates (so intent 2 produces a real
ranking, not a tie), 500 transactions with skewed amounts (so top-5 is non-trivial). Seed
script is idempotent (`npm run db:seed`), and `migrate.ts` auto-creates + seeds on first
`npm run dev` so no manual DB steps are needed.

### API contract

- `POST /api/ask` — body `{ question: string }` (zod-validated, max length).
- Structured envelope for every response:
  ```ts
  type ApiResponse<T> =
    | { success: true; data: T; meta?: { intent: string } }
    | { success: false; error: { code: string; message: string } };
  ```
  `data.type` is one of `text | table | kpi | bar-chart | line-chart`.
- Unsupported question → **HTTP 200**, `success:false`, `error.code: 'UNSUPPORTED_QUESTION'`
  — a normal chat response, not an exception.
- Unexpected errors → caught by error middleware, generic `INTERNAL_ERROR` message to the
  client, full detail logged server-side only.

### Safety-critical flow (`askService`)

`aiProvider.classify(question)` → if unmatched, return `UNSUPPORTED_QUESTION` immediately
(no DB access) → else look up `registry[intentId]` (closed, compile-time-checked `IntentId`
union — an unrecognized id can't reach the DB layer) → `paramsSchema.parse(params)` (zod) →
`intentDef.run(db, validatedParams)` using `better-sqlite3` prepared statements with bound
parameters only, selecting from exactly 4 hand-written SQL strings in source control — never
string-concatenated with user or AI output.

## Frontend (`frontend/`)

```
src/
  main.tsx, App.tsx
  api/ (client.ts, types.ts)
  components/
    chat/ (ChatWindow.tsx, MessageList.tsx, MessageInput.tsx, ChatMessage.tsx)
    results/ (TextAnswer.tsx, DataTable.tsx, KpiCard.tsx, BarChartView.tsx, LineChartView.tsx,
               ErrorBubble.tsx)
    common/ (CopyButton.tsx, LoadingDots.tsx)
  hooks/useChat.ts
  utils/ (toCsv.ts, format.ts)
```

- `useChat.ts` holds message state and a `sendQuestion` handler; `ChatMessage.tsx` switches on
  `data.type` to render the right component.
- Copy affordances: text → copy string; table/chart → copy underlying data as CSV (via
  `toCsv.ts`); PNG export is explicitly a nice-to-have, not required.
- Loading and error states render as distinct chat bubbles (no blank screen / crash).
- Charts built with Recharts — follow the `dataviz` skill's conventions when implementing them.

## Security / validation checklist

- Parameterized queries only, everywhere — enforced by review + `sqlSafety.test.ts`.
- Whitelist-based intent dispatch — unknown intent never reaches SQL.
- zod validation at both the HTTP boundary and the post-classification params boundary.
- CORS restricted to the frontend's configured origin, not `*`.
- `.env.example` only committed; real `.env` gitignored.
- `express.json({ limit: '10kb' })` request-size cap.
- Rate limiting explicitly deferred — called out in README's productionisation section.

## Tests (backend, vitest)

- `aiProvider.classify.test.ts`: one test per intent with the literal example-question
  phrasing, asserting correct `intentId` + extracted params, plus a couple of paraphrases
  per intent.
- `sqlSafety.test.ts`: garbage question → `UNSUPPORTED_QUESTION`, DB layer never called
  (spy-verified); SQL-injection-styled question → still only the whitelisted parameterized
  statement runs, table remains intact; direct registry lookup with a fabricated unknown
  intent id is rejected before `run()`.
- `intents.registry.test.ts`: one test per intent against a small in-memory fixture DB,
  asserting result shape/values match hand-computed expectations.

## README outline

Architecture (in words), assumptions (synthetic data, mock AI, no auth, SQLite for
zero-setup), completed functionality checklist, known limitations (fixed intent set,
no pagination, no auth, frontend untested), and a productionisation section: swap
`MockRuleBasedAiProvider` for a `ClaudeAiProvider` behind the same `AiProvider` interface;
migrate SQLite → Postgres; add authn/authz + real rate limiting; structured logging/APM;
result caching; pagination; CI running lint/typecheck/tests.

## Build order

1. Scaffold both folders + configs; DB schema + seed script; sanity-check seeded data.
2. Backend: AI provider + mock impl, intent registry (4 queries), validation, service/
   controller/routes, error middleware — manually verify via curl for all 4 intents +
   one unsupported question.
3. Backend tests (section above) green.
4. Frontend: chat shell, API client, result renderers one at a time (text → table → KPI →
   bar → line), loading/error states.
5. Polish: copy-to-clipboard, CSV export, chart styling pass, root README, `.env.example`
   files, final manual run-through including a nonsense question and an injection-attempt
   question.
6. Commit history structured along these milestones for a clean, reviewable log.

## Verification

- `cd backend && npm install && npm run dev` — auto-migrates/seeds SQLite, serves API on a
  configured port.
- `cd frontend && npm install && npm run dev` — Vite dev server, chat UI reachable in browser.
- Manually exercise all 4 example questions plus a nonsense question and a
  SQL-injection-styled question through the chat UI; confirm charts/tables/KPI render
  correctly and errors are graceful.
- `cd backend && npm test` — vitest suite (classification, safety, registry) passes.
