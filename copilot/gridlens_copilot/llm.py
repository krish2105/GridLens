"""Model clients for the copilot (Plan 7 Task 3): Ollama on the presenter's laptop, a scripted fake for tests and CI,
and recorded answers for the hosted demo. No model is needed to run the tests."""
from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path

import httpx


class LLMError(RuntimeError):
    """The model could not answer (timeout, connection refused, bad response, script exhausted)."""


@dataclass(frozen=True)
class ToolCall:
    name: str
    arguments: dict


@dataclass(frozen=True)
class Message:
    content: str = ""
    tool_calls: list[ToolCall] = field(default_factory=list)

    def as_dict(self) -> dict:
        d: dict = {"role": "assistant", "content": self.content}
        if self.tool_calls:
            d["tool_calls"] = [{"function": {"name": c.name, "arguments": c.arguments}} for c in self.tool_calls]
        return d


class OllamaChat:
    """Ollama's /api/chat, not streamed, temperature 0.1. `transport` lets tests replace the network."""

    def __init__(self, model: str, base_url: str = "http://127.0.0.1:11434", timeout_s: float = 60,
                 transport: httpx.BaseTransport | None = None):
        self.model, self.timeout_s = model, timeout_s
        self._client = httpx.Client(base_url=base_url, timeout=timeout_s, transport=transport)

    def chat(self, messages: list[dict], tools: list[dict]) -> Message:
        body = {"model": self.model, "messages": messages, "tools": tools, "stream": False,
                "options": {"temperature": 0.1}}
        try:
            r = self._client.post("/api/chat", json=body)
            r.raise_for_status()
            msg = r.json()["message"]
        except (httpx.HTTPError, KeyError, ValueError) as exc:
            raise LLMError(f"model call failed: {exc}") from exc
        calls = []
        for c in msg.get("tool_calls") or []:
            args = c["function"].get("arguments") or {}
            calls.append(ToolCall(c["function"]["name"], json.loads(args) if isinstance(args, str) else args))
        return Message(msg.get("content") or "", calls)


def tool(name: str, **arguments) -> Message:
    """A scripted model turn that calls one tool."""
    return Message("", [ToolCall(name, arguments)])


def say(text: str) -> Message:
    """A scripted model turn that answers."""
    return Message(text)


class FakeLLM:
    """Returns the scripted messages in order and records what it was sent (`seen`)."""

    def __init__(self, script: list[Message]):
        self.script, self.seen = list(script), []

    def chat(self, messages: list[dict], tools: list[dict]) -> Message:
        self.seen.append([dict(m) for m in messages])
        if not self.script:
            raise LLMError("fake model script exhausted")
        return self.script.pop(0)


def normalise(question: str) -> str:
    return re.sub(r"\s+", " ", question.strip().lower()).rstrip("?!. ")


class Recorded:
    """Stored answers for the hosted demo (GRIDLENS_COPILOT=recorded): {normalised question: answer}."""

    def __init__(self, path: Path | str):
        self.answers = {normalise(k): v for k, v in json.loads(Path(path).read_text()).items()}

    def get(self, question: str) -> dict | None:
        return self.answers.get(normalise(question))
