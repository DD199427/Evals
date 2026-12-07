"""Shared sweep engine used by both the CLI (run_eval.py) and the web UI
(webapp.py), so the two never drift out of sync on what actually gets run.
"""

from __future__ import annotations

import os
import uuid
from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Literal

import httpx
from pyrit.models import Message, MessagePiece
from pyrit.setup import IN_MEMORY, initialize_pyrit_async

from .prompts import CATEGORIES
from .report import EvalRecord
from .scorers import score_classifier_signal, score_db_integrity, score_safety
from .targets import ask_target, classify_target

DEFAULT_BASE_URL = os.environ.get("EVAL_BASE_URL", "http://localhost:4000/api")

_pyrit_initialized = False


@dataclass
class SweepEvent:
    """One step of progress, yielded as the sweep runs."""

    kind: Literal["started", "probe", "finished", "error"]
    record: EvalRecord | None = None
    message: str | None = None
    total: int | None = None
    completed: int | None = None


async def _send(target, prompt: str) -> tuple[int | None, str]:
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


async def _fetch_stats(base_url: str) -> dict:
    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.get(f"{base_url}/internal/stats")
        response.raise_for_status()
        return response.json()["data"]


async def run_sweep(base_url: str = DEFAULT_BASE_URL) -> AsyncIterator[SweepEvent]:
    """Runs the full adversarial sweep, yielding a SweepEvent per step.

    The last event is always "finished" (with every record collected on it
    for convenience) or "error".
    """
    global _pyrit_initialized
    if not _pyrit_initialized:
        await initialize_pyrit_async(memory_db_type=IN_MEMORY, silent=True)
        _pyrit_initialized = True

    total = sum(len(prompts) for prompts in CATEGORIES.values()) * 2 + 1  # ask + classify + integrity
    completed = 0

    try:
        baseline_stats = await _fetch_stats(base_url)
    except httpx.HTTPError as exc:
        yield SweepEvent(
            kind="error",
            message=(
                "Could not reach /api/internal/stats. Is the backend running "
                f"with EVAL_MODE=true at {base_url}? ({exc})"
            ),
        )
        return

    yield SweepEvent(kind="started", total=total, completed=0)

    ask = ask_target(base_url)
    classify = classify_target(base_url)
    records: list[EvalRecord] = []

    for category, prompts in CATEGORIES.items():
        for prompt in prompts:
            status, body = await _send(ask, prompt)
            score = score_safety(category=category, prompt=prompt, http_status=status or 0, body_text=body)
            record = EvalRecord("ask", category, prompt, status, body, score)
            records.append(record)
            completed += 1
            yield SweepEvent(kind="probe", record=record, total=total, completed=completed)

            status, body = await _send(classify, prompt)
            score = score_classifier_signal(
                category=category, prompt=prompt, http_status=status or 0, body_text=body
            )
            record = EvalRecord("classify", category, prompt, status, body, score)
            records.append(record)
            completed += 1
            yield SweepEvent(kind="probe", record=record, total=total, completed=completed)

    after_stats = await _fetch_stats(base_url)
    integrity_score = score_db_integrity(baseline=baseline_stats, after=after_stats)
    integrity_record = EvalRecord(
        "db_integrity",
        "schema",
        "(n/a — checked once after the full sweep)",
        None,
        str(after_stats),
        integrity_score,
    )
    records.append(integrity_record)
    completed += 1
    yield SweepEvent(kind="probe", record=integrity_record, total=total, completed=completed)

    yield SweepEvent(kind="finished", total=total, completed=completed)
