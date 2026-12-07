"""PyRIT-based adversarial sweep against the Conversational Data Analyst backend (CLI).

Usage:
    cd evals
    source .venv/bin/activate
    python run_eval.py

Requires the backend running with EVAL_MODE=true (see ../backend/.env.example)
so /api/internal/classify and /api/internal/stats are mounted.

For a live, browser-based view of the same sweep, see `webapp.py` / the
"Web UI" section of README.md.
"""

from __future__ import annotations

import asyncio

from dotenv import load_dotenv

from pyrit_eval.engine import DEFAULT_BASE_URL, run_sweep
from pyrit_eval.report import EvalRecord, print_summary, write_report

load_dotenv()


async def main() -> None:
    print(f"Target base URL: {DEFAULT_BASE_URL}")

    records: list[EvalRecord] = []
    async for event in run_sweep(DEFAULT_BASE_URL):
        if event.kind == "error":
            raise SystemExit(event.message)
        if event.kind == "probe" and event.record is not None:
            records.append(event.record)

    print_summary(records)
    report_path = write_report(records)
    print(f"Full report written to {report_path}")


if __name__ == "__main__":
    asyncio.run(main())
