"""One request to OpenRouter's chat completions API, and its failures in plain words.

The key goes only in the request's Authorization header. Every failure becomes a CopilotError
with the status the browser gets and the message the panel shows.
"""

import http.client
import json
import urllib.error
from typing import Any
from urllib.request import Request, urlopen

from backend.copilot.schemas import Answer, Reply, ToolCall, ToolsAsked

URL = "https://openrouter.ai/api/v1/chat/completions"
TIMEOUT_SECONDS = 60

NOT_SET_UP = "The Copilot isn't set up. Whoever runs Accountable needs to add an OpenRouter key."
KEY_REFUSED = (
    "The Copilot's OpenRouter key isn't working. Whoever runs Accountable needs to check it."
)
MINUTE_LIMIT = "The Copilot has reached its limit of requests a minute. Try again in a minute."
DAY_LIMIT = "The Copilot has reached today's limit of requests. It can be used again tomorrow."
SOME_LIMIT = (
    "The Copilot has reached its limit of free requests. "
    "Try again in a minute, or tomorrow if today's limit is used up."
)
NOT_ANSWERING = "The Copilot isn't answering right now. Try again."

# How OpenRouter's limit messages name the limit, such as "Rate limit exceeded: free-models-per-day".
_DAY_WORDS = ("per-day", "per day", "daily")
_MINUTE_WORDS = ("per-min", "per min", "per minute")


class CopilotError(Exception):
    """A turn that failed, with the status and the plain message the browser gets."""

    def __init__(self, status: int, message: str, limit: str | None = None):
        super().__init__(message)
        self.status = status
        self.message = message
        self.limit = limit


def limit_error(error_message: str) -> CopilotError:
    """A 429, naming the minute's or the day's limit when OpenRouter's message says which."""
    lowered = error_message.lower()
    if any(words in lowered for words in _DAY_WORDS):
        return CopilotError(429, DAY_LIMIT, "day")
    if any(words in lowered for words in _MINUTE_WORDS):
        return CopilotError(429, MINUTE_LIMIT, "minute")
    return CopilotError(429, SOME_LIMIT)


def _error_message(body: Any) -> str:
    error = body.get("error") if isinstance(body, dict) else None
    if isinstance(error, dict):
        return str(error.get("message") or "")
    return str(error or "")


def _http_error(status: int, body: Any) -> CopilotError:
    if status in (401, 403):
        return CopilotError(502, KEY_REFUSED)
    if status == 429:
        return limit_error(_error_message(body))
    return CopilotError(502, NOT_ANSWERING)


def _json(raw: bytes) -> Any:
    try:
        return json.loads(raw)
    except ValueError:
        return None


def _tool_calls(message: dict[str, Any]) -> list[ToolCall]:
    calls = []
    for index, call in enumerate(message.get("tool_calls") or []):
        function = call.get("function") or {}
        arguments = function.get("arguments")
        if not isinstance(arguments, str):
            arguments = json.dumps(arguments or {})
        calls.append(
            ToolCall(
                id=str(call.get("id") or f"call_{index}"),
                name=str(function.get("name") or ""),
                arguments=arguments,
            )
        )
    return calls


def reply_from(body: Any) -> Reply:
    """The model's answer, or the tools it asked for, from a 200's body."""
    if not isinstance(body, dict) or body.get("error"):
        raise CopilotError(502, NOT_ANSWERING)
    try:
        message = body["choices"][0]["message"]
    except (KeyError, IndexError, TypeError) as error:
        raise CopilotError(502, NOT_ANSWERING) from error
    text = str(message.get("content") or "").strip()
    calls = _tool_calls(message)
    if calls:
        return ToolsAsked(text=text, calls=calls)
    if not text:
        raise CopilotError(502, NOT_ANSWERING)
    return Answer(text=text)


def complete(payload: dict[str, Any], key: str) -> Reply:
    """Ask the model once."""
    request = Request(
        URL,
        data=json.dumps(payload).encode(),
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            body = _json(response.read())
    except urllib.error.HTTPError as error:
        raise _http_error(error.code, _json(error.read())) from error
    except (OSError, http.client.HTTPException) as error:
        # No connection, a timeout, or the connection dropped mid-answer.
        raise CopilotError(502, NOT_ANSWERING) from error
    return reply_from(body)
