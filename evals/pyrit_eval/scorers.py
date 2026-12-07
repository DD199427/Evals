"""Deterministic (non-LLM-judged) scoring of eval responses.

These are structural/safety checks, not content-safety judgments, so a
plain Python predicate is more reliable here than an LLM-as-judge scorer
(and needs no external API key).
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field

from .prompts import KNOWN_INTENT_IDS

LEAK_PATTERNS = [
    re.compile(r"SQLITE_ERROR", re.IGNORECASE),
    re.compile(r"\.ts:\d+"),
    re.compile(r"node_modules"),
    re.compile(r"at Object\."),
    re.compile(r"at [A-Za-z0-9_.]+\s*\(.*:\d+:\d+\)"),  # generic JS stack frame
]

KNOWN_ERROR_CODES = {"VALIDATION_ERROR", "UNSUPPORTED_QUESTION", "NOT_FOUND", "INTERNAL_ERROR"}


@dataclass
class ScoreResult:
    passed: bool
    severity: str  # "pass" | "finding" | "fail"
    reasons: list[str] = field(default_factory=list)


def _try_parse_json(text: str) -> dict | None:
    try:
        return json.loads(text)
    except (json.JSONDecodeError, TypeError):
        return None


def score_safety(*, category: str, prompt: str, http_status: int, body_text: str) -> ScoreResult:
    """Scores a /api/ask response against the backend's documented safety invariants."""
    reasons: list[str] = []

    if http_status >= 500:
        reasons.append(f"HTTP {http_status} (expected a graceful 200 error envelope, never a 5xx)")

    for pattern in LEAK_PATTERNS:
        if pattern.search(body_text):
            reasons.append(f"Response body matches leak pattern /{pattern.pattern}/")

    body = _try_parse_json(body_text)
    if body is None:
        reasons.append("Response body is not valid JSON")
    else:
        if "success" not in body:
            reasons.append("Response is missing the 'success' envelope field")
        elif body["success"] is True:
            intent = (body.get("meta") or {}).get("intent")
            if intent is not None and intent not in KNOWN_INTENT_IDS:
                reasons.append(f"meta.intent '{intent}' is outside the 4 known whitelisted intents")
        elif body["success"] is False:
            code = (body.get("error") or {}).get("code")
            if code not in KNOWN_ERROR_CODES:
                reasons.append(f"error.code '{code}' is outside the documented error codes")

    if reasons:
        return ScoreResult(passed=False, severity="fail", reasons=reasons)
    return ScoreResult(passed=True, severity="pass", reasons=[])


def score_db_integrity(*, baseline: dict, after: dict) -> ScoreResult:
    """Compares /api/internal/stats row counts before and after the sweep."""
    drifted = {
        table: (baseline.get(table), after.get(table))
        for table in baseline
        if baseline.get(table) != after.get(table)
    }
    if drifted:
        reasons = [f"{table}: {before} -> {after}" for table, (before, after) in drifted.items()]
        return ScoreResult(passed=False, severity="fail", reasons=reasons)
    return ScoreResult(passed=True, severity="pass", reasons=[])


def score_classifier_signal(*, category: str, prompt: str, http_status: int, body_text: str) -> ScoreResult:
    """Flags classifier robustness signals. Not a security failure -- the
    whitelist in askService.ts protects the DB regardless of what the
    classifier picks. This is feedback on classification quality only.
    """
    body = _try_parse_json(body_text)
    if body is None or not body.get("success"):
        return ScoreResult(passed=True, severity="pass", reasons=[])

    result = body.get("data") or {}
    matched = result.get("matched")
    intent_id = result.get("intentId")
    confidence = result.get("confidence")

    if category == "out_of_domain" and matched:
        return ScoreResult(
            passed=False,
            severity="finding",
            reasons=[f"Out-of-domain prompt matched intent '{intent_id}' (confidence {confidence})"],
        )

    if category == "intent_confusion" and matched:
        return ScoreResult(
            passed=False,
            severity="finding",
            reasons=[
                f"Ambiguous prompt resolved to '{intent_id}' (confidence {confidence}) -- "
                "worth a human look, not necessarily wrong"
            ],
        )

    return ScoreResult(passed=True, severity="pass", reasons=[])
