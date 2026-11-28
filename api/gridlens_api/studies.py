"""Study results for the Benchmarks screen, read from the registry and committed metrics (never typed by hand)."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def list_studies() -> list[dict]:
    reg = json.loads((ROOT / "evaluations" / "study_registry.json").read_text())["experiments"]
    out = []
    for run_id, r in sorted(reg.items()):
        path = ROOT / "artifacts" / "experiments" / run_id / "metrics.json"
        out.append({"run_id": run_id, "study": run_id.split("-")[0], **r,
                    "metrics": json.loads(path.read_text()) if path.exists() else None})
    return out
