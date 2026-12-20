"""A turn's request and its answer.

The request is the conversation so far: the person's messages, the model's and the tools'
results. It never carries instructions or tools: the server adds its own.
"""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from backend.crm.schemas import plain_error

MOST_MESSAGES = 100
LONGEST_QUESTION = 2_000
# Lookups are cut to 50 records in the browser, so a result this long is never needed.
LONGEST_TOOL_RESULT = 60_000
LONGEST_ANSWER = 20_000
LONGEST_ARGUMENTS = 20_000

TOO_LONG = "This conversation is too long. Start a new conversation."
QUESTION_TOO_LONG = f"Keep the question to {LONGEST_QUESTION:,} characters or fewer"


class Message(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ToolCall(BaseModel):
    id: Annotated[str, Field(min_length=1, max_length=200)]
    name: Annotated[str, Field(min_length=1, max_length=100)]
    # The arguments as the model wrote them: JSON text, which the browser reads.
    arguments: Annotated[str, Field(max_length=LONGEST_ARGUMENTS)]


class PersonMessage(Message):
    role: Literal["user"]
    content: str

    @field_validator("content")
    @classmethod
    def short_enough(cls, value: str) -> str:
        if len(value) > LONGEST_QUESTION:
            raise plain_error(QUESTION_TOO_LONG)
        return value


class ModelMessage(Message):
    role: Literal["assistant"]
    content: Annotated[str, Field(max_length=LONGEST_ANSWER)] = ""
    tool_calls: list[ToolCall] = []


class ToolResult(Message):
    role: Literal["tool"]
    tool_call_id: Annotated[str, Field(min_length=1, max_length=200)]
    content: Annotated[str, Field(max_length=LONGEST_TOOL_RESULT)]


ConversationMessage = Annotated[
    PersonMessage | ModelMessage | ToolResult, Field(discriminator="role")
]


class TurnRequest(BaseModel):
    messages: Annotated[list[ConversationMessage], Field(min_length=1)]

    @field_validator("messages", mode="before")
    @classmethod
    def not_too_many(cls, value: object) -> object:
        if isinstance(value, list) and len(value) > MOST_MESSAGES:
            raise plain_error(TOO_LONG)
        return value


class Answer(BaseModel):
    kind: Literal["answer"] = "answer"
    text: str


class ToolsAsked(BaseModel):
    kind: Literal["tools"] = "tools"
    text: str = ""
    calls: list[ToolCall]


Reply = Answer | ToolsAsked


class CopilotStatus(BaseModel):
    configured: bool
    model: str
