"""OpenRouter, stood in for at the network: `urlopen` in the client is replaced by a fake that
records each request and gives the answers the test lines up, in OpenRouter's own shapes."""

import io
import json
import urllib.error
from email.message import Message
from typing import Any

import pytest

from backend.copilot import openrouter

TEST_KEY = "sk-or-v1-unit-test-key-0000"


def chat_answer(text: str) -> dict[str, Any]:
    return {
        "id": "gen-1",
        "object": "chat.completion",
        "model": "openrouter/free",
        "choices": [
            {
                "index": 0,
                "finish_reason": "stop",
                "message": {"role": "assistant", "content": text, "refusal": None},
            }
        ],
    }


def tool_calls_answer(*calls: tuple[str, str, dict[str, Any]], text: str = "") -> dict[str, Any]:
    return {
        "id": "gen-2",
        "object": "chat.completion",
        "choices": [
            {
                "index": 0,
                "finish_reason": "tool_calls",
                "message": {
                    "role": "assistant",
                    "content": text,
                    "tool_calls": [
                        {
                            "id": call_id,
                            "index": index,
                            "type": "function",
                            "function": {"name": name, "arguments": json.dumps(arguments)},
                        }
                        for index, (call_id, name, arguments) in enumerate(calls)
                    ],
                },
            }
        ],
    }


def error_body(status: int, message: str) -> dict[str, Any]:
    return {"error": {"message": message, "code": status}}


class FakeResponse(io.BytesIO):
    status = 200


class FakeOpenRouter:
    """Answers each request with the next of the answers lined up, and keeps every request."""

    def __init__(self) -> None:
        self.requests: list[Any] = []
        self._answers: list[tuple[int, Any] | BaseException] = []

    def answer(self, body: Any, status: int = 200) -> None:
        self._answers.append((status, body))

    def fail(self, error: BaseException) -> None:
        self._answers.append(error)

    @property
    def bodies(self) -> list[dict[str, Any]]:
        return [json.loads(request.data) for request in self.requests]

    def __call__(self, request, timeout=None):
        self.requests.append(request)
        answer = self._answers.pop(0)
        if isinstance(answer, BaseException):
            raise answer
        status, body = answer
        raw = body if isinstance(body, bytes) else json.dumps(body).encode()
        if status >= 400:
            raise urllib.error.HTTPError(
                request.full_url, status, "Error", Message(), io.BytesIO(raw)
            )
        return FakeResponse(raw)


@pytest.fixture
def openrouter_net(monkeypatch) -> FakeOpenRouter:
    fake = FakeOpenRouter()
    monkeypatch.setattr(openrouter, "urlopen", fake)
    return fake


@pytest.fixture
def with_key(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", TEST_KEY)
