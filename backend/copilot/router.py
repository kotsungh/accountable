"""The Copilot's two routes: whether it's set up, and one turn of a conversation.

Both need a good sign-in token, but neither opens a database connection: the person's name comes
from the token. A turn always sends the server's own instructions and tools, never the request's.
"""

import json
from functools import cache
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException

from backend import auth, clock
from backend.copilot import model, untrusted
from backend.copilot.instructions import instructions
from backend.copilot.openrouter import CopilotError
from backend.copilot.schemas import (
    Answer,
    CopilotStatus,
    ModelMessage,
    PersonMessage,
    ToolResult,
    ToolsAsked,
    TurnRequest,
)

TOOLS_FILE = Path(__file__).with_name("tools.json")

router = APIRouter(prefix="/copilot", tags=["copilot"])


@cache
def tools() -> list[dict[str, Any]]:
    """Every tool, as OpenRouter's chat completions API takes them."""
    described = json.loads(TOOLS_FILE.read_text(encoding="utf-8"))
    return [{"type": "function", "function": tool} for tool in described]


def _for_model(message: PersonMessage | ModelMessage | ToolResult) -> dict[str, Any]:
    if isinstance(message, ToolResult):
        content = untrusted.wrap(message.content)
        return {"role": "tool", "tool_call_id": message.tool_call_id, "content": content}
    if isinstance(message, ModelMessage) and message.tool_calls:
        calls = [
            {"id": c.id, "type": "function", "function": {"name": c.name, "arguments": c.arguments}}
            for c in message.tool_calls
        ]
        return {"role": "assistant", "content": message.content or None, "tool_calls": calls}
    return {"role": message.role, "content": message.content}


def payload(request: TurnRequest, person_name: str) -> dict[str, Any]:
    """The body sent to the model: the server's instructions, the conversation and the tools."""
    system = instructions(clock.today(), str(clock.zone()), person_name)
    return {
        "model": model.model_name(),
        "messages": [
            {"role": "system", "content": system},
            *(_for_model(message) for message in request.messages),
        ],
        "tools": tools(),
    }


@router.get("", response_model=CopilotStatus)
def copilot_status():
    """Whether the Copilot is set up, and the model's name."""
    return {"configured": model.configured(), "model": model.model_name()}


@router.post("/turn", response_model=Answer | ToolsAsked)
def turn(request: TurnRequest, person_name: auth.SignedInName):
    """Asks the model once, and returns its answer or the tools it asked for."""
    try:
        return model.complete(payload(request, person_name))
    except CopilotError as error:
        raise HTTPException(error.status, error.message) from error
