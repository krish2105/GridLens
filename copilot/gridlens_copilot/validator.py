"""Output validator (Plan 7 Task 3): no citation, no claim.

`check(text, evidence)` returns the problems in a draft answer:
- a sentence without a citation marker ([run:…], [log:…], [doc:…] or [request:…]);
- a marker that is not in the evidence the tools returned;
- a number (or clock time) not found in the evidence that sentence cites, after rounding the evidence to the
  precision shown; a step number inside the sentence's own marker counts as cited;
- control language ("I have set", "discharging now", "approved", …): the copilot can only propose.
Identifiers such as T4 or J1 are names, not numbers.
"""
from __future__ import annotations

import re

MARKER = re.compile(r"\[((?:run|log|doc|request):[^\]\s]+)\]")
TIME = re.compile(r"(?<![\w:])\d{1,2}:\d{2}(?![\w:])")
NUMBER = re.compile(r"(?<![\w.:])-?\d+(?:\.\d+)?(?![\w:])")
CONTROL = ("i have set", "i've set", "i set the", "i have switched", "i switched", "i have started", "i started",
           "i have stopped", "i stopped", "i have shed", "i shed", "discharging now", "charging now",
           "i will discharge", "i will charge", "approved")


def sentences(text: str) -> list[str]:
    return [s for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s]


def _numbers(s: str) -> list[str]:
    return NUMBER.findall(s)


def _grounded(shown: str, evidence: str) -> bool:
    decimals = len(shown.split(".")[1]) if "." in shown else 0
    value = float(shown)
    return any(round(float(e), decimals) == value for e in re.findall(r"-?\d+(?:\.\d+)?", evidence))


def check(text: str, evidence: dict[str, str]) -> list[str]:
    problems: list[str] = []
    for s in sentences(text):
        markers = MARKER.findall(s)
        lowered = s.lower()
        for phrase in CONTROL:
            if re.search(rf"(?<!\w){re.escape(phrase)}(?!\w)", lowered):
                problems.append(f"control language {phrase!r}: the copilot cannot act, only propose: {s!r}")
        if not markers:
            problems.append(f"no citation: {s!r}")
            continue
        missing = [m for m in markers if m not in evidence]
        problems += [f"marker {m} is not in the evidence" for m in missing]
        cited = "\n".join(evidence.get(m, "") for m in markers)
        anchors = "\n".join(m.split("#", 1)[1] for m in markers if "#" in m)
        body = MARKER.sub(" ", s)
        for t in TIME.findall(body):
            if t not in cited:
                problems.append(f"time {t} is not in the cited evidence: {s!r}")
        for n in _numbers(TIME.sub(" ", body)):
            if not (_grounded(n, cited) or n in anchors.split("\n")):
                problems.append(f"number {n} is not in the cited evidence: {s!r}")
    return problems
