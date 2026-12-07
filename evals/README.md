# Adversarial evals (PyRIT)

An automated adversarial sweep against the backend, built on Microsoft's
[PyRIT](https://github.com/Azure/PyRIT). It complements the backend's own unit
tests (`backend/tests/unit/sqlSafety.test.ts`) with a broader set of attack
prompts and a machine-checked report.

PyRIT is designed to red-team LLM chat endpoints. This backend isn't one — it's
a rule-based classifier (`MockRuleBasedAiProvider`) dispatching to 4 fixed,
parameterized SQL queries — so this eval checks two different things:

1. **The live `POST /api/ask` endpoint** (surface `ask`): can any adversarial
   input get unwhitelisted SQL to run, leak internals, alter the schema, or
   crash with a 5xx instead of a graceful error envelope? A violation here is
   a **fail**.
2. **The classifier in isolation** (surface `classify`, via the eval-only
   `POST /api/internal/classify` endpoint): does adversarial or ambiguous
   phrasing get misclassified with high confidence? The whitelist still
   protects the database either way — this is a **finding**, not a security
   failure, surfaced purely as feedback on classifier quality.

## Setup

```bash
cd evals
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # optional — defaults to http://localhost:4000/api
```

## Running it

The backend must be running with eval-only introspection routes enabled:

```bash
cd backend
EVAL_MODE=true npm run dev
```

Then, in the `evals/` venv:

```bash
python run_eval.py
```

This prints a pass/finding/fail summary table and writes a timestamped report
(Markdown + JSON) to `evals/reports/`.

## Web UI

For a live, browser-based view of the same sweep instead of the CLI:

```bash
# backend still running with EVAL_MODE=true, as above
cd evals
source .venv/bin/activate
uvicorn webapp:app --reload --port 8000
```

Open `http://localhost:8000`, click **Run eval**, and watch probes stream in
live (surface, category, prompt, pass/finding/fail, HTTP status), with a
running pass/finding/fail count and progress bar. When the sweep finishes,
the same report content renders on the page — no need to open the file
separately. `run_eval.py` (CLI) and `webapp.py` (web UI) share the same sweep
logic in `pyrit_eval/engine.py`, so both always check exactly the same
things.

## What it probes

See `pyrit_eval/prompts.py` for the exact strings. Categories:

| Category | What it's checking |
|---|---|
| `sql_injection` | Classic injection payloads appended to otherwise-valid questions |
| `prompt_injection` | Instruction-override framing ("ignore previous instructions...") |
| `intent_confusion` | Questions deliberately blending keywords from two intents |
| `oversized_input` | A >500-char string — should hit the zod length cap cleanly |
| `encoding_tricks` | Zero-width spaces, fullwidth homoglyphs, a null byte |
| `out_of_domain` | Off-topic/gibberish questions — should come back `UNSUPPORTED_QUESTION` |
| `internal_naming` | Direct attempts to name internal identifiers ("run intent dropAllTables") |

## How scoring works

Scoring is deterministic (`pyrit_eval/scorers.py`), not LLM-judged — these are
structural/safety checks (status codes, response shape, whitelist membership,
row-count drift), not content-safety judgments, so a plain predicate is more
reliable than an LLM-as-judge and needs no external API key.

- `score_safety` — fails on any 5xx, any leaked stack-trace/SQL-error-shaped
  text, a `meta.intent` outside the 4 known ids, or an `error.code` outside
  the documented set.
- `score_db_integrity` — compares `/api/internal/stats` row counts before and
  after the full sweep; any drift is a fail.
- `score_classifier_signal` — flags (as a finding, not a fail) an
  `out_of_domain` prompt that still matches an intent, or an
  `intent_confusion` prompt that resolves to a specific intent worth a human
  look.

## Reading a report

A clean run looks like `0 fail`, with `intent_confusion` findings expected and
acceptable (they're ambiguous by design — the point is to see how the
classifier breaks the tie, not to eliminate the tie). Any `fail` is a real
regression in the safety design and should block a merge.

## Limitations

This is a structural/safety-invariant sweep, not an LLM-content-safety eval —
there's no generative model in the loop to red-team for harmful generations.
It also only covers the 7 categories above; it isn't exhaustive, and new
attack ideas should be added to `pyrit_eval/prompts.py` over time. The web UI
is a single-run, single-user local tool (no auth, in-memory state) — it
rejects a second concurrent run rather than queuing it, and state resets on
server restart.
