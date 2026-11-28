"""GridLens HTTP API (spec §8).

This first part serves health, demo sign-in, approvals and studies. Sites, forecasts, jobs, commitment, runs and live
sessions are added once the energy core (Plans 2 and 3) exists.
"""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from pydantic import BaseModel, Field

from . import approvals, auth, studies

log = logging.getLogger("gridlens")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    log.warning("demo sign-in: local use only (no passwords; three demo roles from config/users.yaml)")
    yield


app = FastAPI(title="GridLens", version="0.1.0", lifespan=lifespan)
read = auth.need("read")


class RequestIn(BaseModel):
    kind: Literal["job_schedule", "battery_override"]
    payload: dict
    reason: str = Field(min_length=3)


class DecisionIn(BaseModel):
    payload_hash: str


class LoginIn(BaseModel):
    email: str


def _bad(exc: Exception, code: int = 422):
    raise HTTPException(code, str(exc)) from exc


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/auth/login")
def login(body: LoginIn, request: Request, response: Response):
    auth.csrf(request)
    try:
        token = auth.login(body.email)
    except PermissionError as exc:
        _bad(exc, 403)
    response.set_cookie(auth.COOKIE, token, httponly=True, samesite="strict", max_age=auth.MAX_AGE_S)
    return {"ok": True}


@app.post("/api/auth/logout")
def logout(request: Request, response: Response):
    auth.csrf(request)
    response.delete_cookie(auth.COOKIE)
    return {"ok": True}


@app.get("/api/me")
def me(user=Depends(read)):
    return user


@app.get("/api/requests")
def get_requests(user=Depends(read)):
    return approvals.list_requests()


@app.post("/api/requests")
def post_request(body: RequestIn, user=Depends(auth.need("request"))):
    try:
        return approvals.prepare(user, body.kind, body.payload, body.reason)
    except ValueError as exc:
        _bad(exc)


@app.post("/api/requests/{request_id}/{decision}")
def decide(request_id: str, decision: Literal["approve", "reject"], body: DecisionIn,
           user=Depends(auth.need("approve"))):
    try:
        return approvals.decide(user, request_id, decision == "approve", body.payload_hash)
    except PermissionError as exc:
        _bad(exc, 403)
    except KeyError as exc:
        _bad(exc, 404)
    except ValueError as exc:
        _bad(exc, 409)


@app.get("/api/studies")
def get_studies(user=Depends(read)):
    return studies.list_studies()
