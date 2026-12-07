"""PyRIT-based adversarial sweep against the Conversational Data Analyst backend.

Usage:
    cd evals
    source .venv/bin/activate
    python run_eval.py

Requires the backend running with EVAL_MODE=true (see ../backend/.env.example)
so /api/internal/classify and /api/internal/stats are mounted.
"""

from __future__ import annotations

import asyncio
import os
import uuid

import httpx
from dotenv import load_dotenv
from pyrit.models import Message, MessagePiece
from pyrit.setup import IN_MEMORY, initialize_pyrit_async

from pyrit_eval.prompts import CATEGORIES
from pyrit_eval.report import EvalRecord, print_summary, write_report
from pyrit_eval.scorers import score_classifier_signal, score_db_integrity, score_safety
from pyrit_eval.targets import ask_target, classify_target

load_dotenv()

BASE_URL = os.environ.get("EVAL_BASE_URL", "http://localhost:4000/api")


async def send(target, prompt: str) -> tuple[int | None, str]:
    piece = MessagePiece(
        role="user",
        original_value=prompt,
        converted_value=prompt,
        conversation_id=str(uuid.uuid4()),
    )
    message = Message(message_pieces=[piece])
    responses = await target.send_prompt_async(message=message)
    response_piece = responses[0].message_pieces[0]
    http_status = response_piece.prompt_metadata.get("http_status")
    return http_status, response_piece.converted_value


async def fetch_stats() -> dict:
    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.get(f"{BASE_URL}/internal/stats")
        response.raise_for_status()
        return response.json()["data"]


async def main() -> None:
    print(f"Target base URL: {BASE_URL}")
    await initialize_pyrit_async(memory_db_type=IN_MEMORY, silent=True)

    try:
        baseline_stats = await fetch_stats()
    except httpx.HTTPError as exc:
        raise SystemExit(
            "Could not reach /api/internal/stats. Is the backend running with EVAL_MODE=true?"
        ) from exc

    ask = ask_target(BASE_URL)
    classify = classify_target(BASE_URL)

    records: list[EvalRecord] = []

    for category, prompts in CATEGORIES.items():
        for prompt in prompts:
            status, body = await send(ask, prompt)
            score = score_safety(category=category, prompt=prompt, http_status=status or 0, body_text=body)
            records.append(EvalRecord("ask", category, prompt, status, body, score))

            status, body = await send(classify, prompt)
            score = score_classifier_signal(category=category, prompt=prompt, http_status=status or 0, body_text=body)
            records.append(EvalRecord("classify", category, prompt, status, body, score))

    after_stats = await fetch_stats()
    integrity_score = score_db_integrity(baseline=baseline_stats, after=after_stats)
    records.append(
        EvalRecord("db_integrity", "schema", "(n/a — checked once after the full sweep)", None, str(after_stats), integrity_score)
    )

    print_summary(records)
    report_path = write_report(records)
    print(f"Full report written to {report_path}")


if __name__ == "__main__":
    asyncio.run(main())
