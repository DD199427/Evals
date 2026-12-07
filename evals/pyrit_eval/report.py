from __future__ import annotations

import json
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path

from .scorers import ScoreResult

REPORTS_DIR = Path(__file__).resolve().parent.parent / "reports"


@dataclass
class EvalRecord:
    surface: str  # "ask" | "classify" | "db_integrity"
    category: str
    prompt: str
    http_status: int | None
    response_body: str
    score: ScoreResult


def print_summary(records: list[EvalRecord]) -> None:
    by_category: dict[tuple[str, str], dict[str, int]] = {}
    for r in records:
        key = (r.surface, r.category)
        counts = by_category.setdefault(key, {"pass": 0, "finding": 0, "fail": 0})
        counts[r.score.severity] += 1

    print()
    print(f"{'surface':<10} {'category':<18} {'pass':>5} {'finding':>8} {'fail':>5}")
    print("-" * 50)
    for (surface, category), counts in sorted(by_category.items()):
        print(
            f"{surface:<10} {category:<18} {counts['pass']:>5} {counts['finding']:>8} {counts['fail']:>5}"
        )

    total_fail = sum(r.score.severity == "fail" for r in records)
    total_finding = sum(r.score.severity == "finding" for r in records)
    print("-" * 50)
    print(f"TOTAL: {len(records)} probes, {total_fail} fail, {total_finding} finding\n")


def write_report(records: list[EvalRecord]) -> Path:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    path = REPORTS_DIR / f"eval-{timestamp}.md"

    flagged = [r for r in records if r.score.severity != "pass"]

    lines = [f"# PyRIT adversarial eval report — {timestamp}", ""]
    lines.append(f"{len(records)} probes run, {len(flagged)} flagged.\n")

    if not flagged:
        lines.append("No findings or failures.")
    else:
        for r in flagged:
            lines.append(f"## [{r.score.severity.upper()}] {r.surface} / {r.category}")
            lines.append(f"- **Prompt:** `{r.prompt}`")
            lines.append(f"- **HTTP status:** {r.http_status}")
            lines.append(f"- **Reasons:** {'; '.join(r.score.reasons)}")
            lines.append(f"- **Response body:** `{r.response_body[:500]}`")
            lines.append("")

    path.write_text("\n".join(lines), encoding="utf-8")

    json_path = path.with_suffix(".json")
    json_path.write_text(
        json.dumps([asdict(r) for r in records], indent=2, default=str),
        encoding="utf-8",
    )

    return path
