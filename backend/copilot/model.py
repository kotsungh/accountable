"""Which model answers: the test Copilot under the test sign-in, OpenRouter otherwise."""

from typing import Any

from backend import settings
from backend.copilot import openrouter, scripted_model
from backend.copilot.openrouter import CopilotError
from backend.copilot.schemas import Reply

TEST_MODEL = "test"


def configured() -> bool:
    return settings.test_sign_in() or bool(settings.openrouter_api_key())


def model_name() -> str:
    return TEST_MODEL if settings.test_sign_in() else settings.openrouter_model()


def complete(payload: dict[str, Any]) -> Reply:
    """Ask the model once. The test sign-in never reaches OpenRouter, even with a key set."""
    if settings.test_sign_in():
        return scripted_model.complete(payload)
    key = settings.openrouter_api_key()
    if not key:
        raise CopilotError(503, openrouter.NOT_SET_UP)
    return openrouter.complete(payload, key)
