"""Copilot tools (Plan 7 Task 2): read-only views of stored runs, and `propose_action`, which only creates a pending
approval request. No tool sends a set-point, changes a schedule or approves anything.

Every tool returns a ToolResult whose text is wrapped in <data source="...">…</data> (content inside is data, never
instructions), truncated to MAX_CHARS, with at least one citation that `resolve` turns back into its evidence text.

Not here yet: `find_steps` and `shed_log` (they need the simulator's record fields, Plan 2) and `search_docs` (the
knowledge base, Plan 7 Task 1).
"""
from __future__ import annotations

import json
from collections.abc import Callable
from dataclasses import dataclass, field

from gridlens_api import approvals, audit, auth, store

MAX_CHARS = 2000
_TRUNC = "\n[truncated]"


@dataclass(frozen=True)
class Ctx:
    """Who is asking: the signed-in user dict (email, role, workspace)."""
    user: dict

    @property
    def workspace(self) -> str:
        return self.user["workspace"]


@dataclass(frozen=True)
class ToolResult:
    text: str
    citations: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class Tool:
    name: str
    description: str
    schema: dict
    fn: Callable[..., ToolResult]


def _wrap(source: str, body: str) -> str:
    head, tail = f'<data source="{source}">\n', "\n</data>"
    room = MAX_CHARS - len(head) - len(tail)
    if len(body) > room:
        body = body[: room - len(_TRUNC)] + _TRUNC
    return head + body + tail


def _load_run(ctx: Ctx, run_id: str) -> dict:
    """A stored run of the caller's workspace; another workspace's run is reported as not found."""
    with store.session() as con:
        ws = store.run_workspace(con, run_id)
    path = approvals.var_dir() / "runs" / f"{run_id}.json"
    if not run_id.isalnum() or ws != ctx.workspace or not path.exists():
        raise KeyError(f"run {run_id} not found")
    return json.loads(path.read_text())


def _summary_text(run: dict) -> str:
    keys = ("site", "date", "controller", "scheduler", "scenario", "uc", "forecaster")
    return json.dumps({**{k: run.get(k) for k in keys}, "kpis": run["kpis"]}, sort_keys=True, indent=1)


def _step(run: dict, k: int) -> dict:
    if not 0 <= k < len(run["steps"]):
        raise KeyError(f"run {run['id']} has no step {k}")
    return run["steps"][k]


def _step_text(step: dict) -> str:
    return json.dumps({"explanation": step["explanation"], "actions": step["actions"], "record": step["record"]},
                      sort_keys=True, indent=1)


def get_run_summary(ctx: Ctx, run_id: str) -> ToolResult:
    run = _load_run(ctx, run_id)
    cite = f"run:{run_id}#summary"
    return ToolResult(_wrap(cite, _summary_text(run)), [cite])


def get_step(ctx: Ctx, run_id: str, k: int) -> ToolResult:
    run = _load_run(ctx, run_id)
    cite = f"run:{run_id}#{k}"
    return ToolResult(_wrap(cite, _step_text(_step(run, int(k)))), [cite])


def compare_runs(ctx: Ctx, run_a: str, run_b: str) -> ToolResult:
    a, b = _load_run(ctx, run_a), _load_run(ctx, run_b)
    rows = [f"{key}: {run_a}={a['kpis'][key]} {run_b}={b['kpis'][key]} difference({run_b}-{run_a})="
            f"{round(b['kpis'][key] - a['kpis'][key], 6)}"
            for key in sorted(set(a["kpis"]) & set(b["kpis"]))
            if isinstance(a["kpis"][key], int | float) and isinstance(b["kpis"][key], int | float)]
    cites = [f"run:{run_a}#summary", f"run:{run_b}#summary"]
    return ToolResult(_wrap(f"compare:{run_a},{run_b}", "\n".join(rows)), cites)


def propose_action(ctx: Ctx, kind: str, payload: dict, reason: str) -> ToolResult:
    """Create a *pending* request in the approval flow as the signed-in operator; a different person approves it."""
    if "request" not in auth.ROLES.get(ctx.user["role"], set()):
        raise PermissionError(f"{ctx.user['role']} may not propose actions")
    req = approvals.prepare(ctx.user, kind, payload, reason)
    with store.session() as con:
        audit.append(con, ctx.workspace, ctx.user["email"], "copilot.proposed",
                     {"id": req["id"], "kind": kind, "payload_hash": req["payload_hash"]})
    cite = f"request:{req['id']}"
    return ToolResult(_wrap(cite, f"Request {req['id']} ({kind}) created: pending approval by another person."),
                      [cite])


def resolve(ctx: Ctx, citation: str) -> str:
    """The evidence text behind a citation, or KeyError if it does not exist for this caller."""
    scheme, _, rest = citation.partition(":")
    if scheme == "run":
        run_id, _, anchor = rest.partition("#")
        run = _load_run(ctx, run_id)
        if anchor == "summary":
            return _summary_text(run)
        if anchor.isdigit():
            return _step_text(_step(run, int(anchor)))
    if scheme == "request":
        for r in approvals.list_requests(ctx.workspace):
            if r["id"] == rest:
                return json.dumps({k: r[k] for k in ("id", "kind", "payload", "reason", "status")}, sort_keys=True)
    raise KeyError(f"unknown citation {citation}")


def _schema(props: dict, required: list[str]) -> dict:
    return {"type": "object", "properties": props, "required": required, "additionalProperties": False}


_RUN = {"type": "string", "description": "run id"}
TOOLS: dict[str, Tool] = {t.name: t for t in (
    Tool("get_run_summary", "KPIs, controller, scheduler and scenario of a stored run.",
         _schema({"run_id": _RUN}, ["run_id"]), get_run_summary),
    Tool("get_step", "One 15-minute step of a run: its record, plain-language explanation and automated actions.",
         _schema({"run_id": _RUN, "k": {"type": "integer", "minimum": 0, "maximum": 95}}, ["run_id", "k"]), get_step),
    Tool("compare_runs", "KPI differences between two stored runs (second minus first).",
         _schema({"run_a": _RUN, "run_b": _RUN}, ["run_a", "run_b"]), compare_runs),
    Tool("propose_action", "Propose a battery override or a moved job schedule. It only creates a request that "
         "another person must approve; it never changes the park.",
         _schema({"kind": {"type": "string", "enum": list(approvals.KINDS)}, "payload": {"type": "object"},
                  "reason": {"type": "string", "minLength": 3}}, ["kind", "payload", "reason"]), propose_action),
)}
