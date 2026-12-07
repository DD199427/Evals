"""Small local web UI for the PyRIT adversarial sweep.

Usage:
    cd evals
    source .venv/bin/activate
    uvicorn webapp:app --reload --port 8000

Then open http://localhost:8000 — click "Run eval" and watch probes stream
in live. Requires the backend running with EVAL_MODE=true, same as the CLI.
"""

from __future__ import annotations

import asyncio
import json
from dataclasses import asdict
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

from pyrit_eval.engine import DEFAULT_BASE_URL, run_sweep
from pyrit_eval.report import EvalRecord, write_report

load_dotenv()

app = FastAPI(title="Conversational Data Analyst — Adversarial Eval UI")

STATIC_DIR = Path(__file__).resolve().parent / "static"
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


class RunState:
    def __init__(self) -> None:
        self.status: str = "idle"  # idle | running | finished | error
        self.records: list[EvalRecord] = []
        self.total: int = 0
        self.completed: int = 0
        self.error: str | None = None
        self.report_path: str | None = None
        self.subscribers: list[asyncio.Queue] = []
        self.lock = asyncio.Lock()

    def reset(self) -> None:
        self.status = "running"
        self.records = []
        self.total = 0
        self.completed = 0
        self.error = None
        self.report_path = None

    async def broadcast(self, event: dict[str, Any]) -> None:
        for queue in list(self.subscribers):
            await queue.put(event)


state = RunState()


def _event_to_dict(kind: str, **extra: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {"kind": kind}
    payload.update(extra)
    return payload


def _record_to_dict(record: EvalRecord) -> dict[str, Any]:
    return asdict(record)


async def _execute_sweep() -> None:
    try:
        async for event in run_sweep(DEFAULT_BASE_URL):
            if event.kind == "started":
                state.total = event.total or 0
                state.completed = event.completed or 0
                await state.broadcast(_event_to_dict("started", total=state.total))
            elif event.kind == "probe" and event.record is not None:
                state.records.append(event.record)
                state.completed = event.completed or state.completed
                await state.broadcast(
                    _event_to_dict(
                        "probe",
                        record=_record_to_dict(event.record),
                        completed=state.completed,
                        total=state.total,
                    )
                )
            elif event.kind == "error":
                state.status = "error"
                state.error = event.message
                await state.broadcast(_event_to_dict("error", message=event.message))
                return
            elif event.kind == "finished":
                state.status = "finished"
                report_path = write_report(state.records)
                state.report_path = str(report_path)
                summary = _summary(state.records)
                await state.broadcast(
                    _event_to_dict("finished", summary=summary, report_path=str(report_path))
                )
    except Exception as exc:  # surfaces unexpected errors to the UI instead of hanging it
        state.status = "error"
        state.error = str(exc)
        await state.broadcast(_event_to_dict("error", message=str(exc)))


def _summary(records: list[EvalRecord]) -> dict[str, Any]:
    by_category: dict[str, dict[str, int]] = {}
    for r in records:
        key = f"{r.surface} / {r.category}"
        counts = by_category.setdefault(key, {"pass": 0, "finding": 0, "fail": 0})
        counts[r.score.severity] += 1
    return {
        "total": len(records),
        "fail": sum(r.score.severity == "fail" for r in records),
        "finding": sum(r.score.severity == "finding" for r in records),
        "by_category": by_category,
    }


@app.get("/")
async def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.post("/api/run")
async def start_run() -> dict[str, Any]:
    async with state.lock:
        if state.status == "running":
            return {"ok": False, "message": "A sweep is already running."}
        state.reset()
        asyncio.create_task(_execute_sweep())
    return {"ok": True}


@app.get("/api/events")
async def events(request: Request) -> StreamingResponse:
    queue: asyncio.Queue = asyncio.Queue()
    state.subscribers.append(queue)

    async def event_stream():
        try:
            # Catch a late-connecting client up on what's already happened.
            snapshot = _event_to_dict(
                "snapshot",
                status=state.status,
                total=state.total,
                completed=state.completed,
                records=[_record_to_dict(r) for r in state.records],
            )
            yield f"data: {json.dumps(snapshot)}\n\n"

            while True:
                if await request.is_disconnected():
                    break
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield f"data: {json.dumps(event)}\n\n"
                    if event["kind"] in ("finished", "error"):
                        break
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
        finally:
            if queue in state.subscribers:
                state.subscribers.remove(queue)

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@app.get("/api/report/latest")
async def latest_report() -> dict[str, Any]:
    if not state.report_path:
        return {"ok": False, "message": "No report yet — run a sweep first."}
    content = Path(state.report_path).read_text(encoding="utf-8")
    return {"ok": True, "path": state.report_path, "markdown": content}
