import pytest

from backend.copilot import openrouter
from backend.copilot.openrouter import CopilotError
from backend.copilot.schemas import Answer, ToolsAsked
from backend.tests.copilot.conftest import TEST_KEY, chat_answer, error_body

PAYLOAD = {"model": "openrouter/free", "messages": [{"role": "user", "content": "Hi"}]}


@pytest.mark.parametrize(
    ("message", "limit"),
    [
        ("Rate limit exceeded: free-models-per-min.", "minute"),
        ("Rate limit exceeded: 20 requests per minute", "minute"),
        ("Rate limit exceeded: free-models-per-day. Add 10 credits", "day"),
        ("You've used your daily allowance", "day"),
        ("Provider is temporarily rate-limited upstream", None),
        ("", None),
    ],
)
def test_the_limit_is_told_by_openrouters_message(message, limit):
    error = openrouter.limit_error(message)
    assert error.status == 429
    assert error.limit == limit


def test_a_request_is_a_post_of_the_payload_as_json(openrouter_net):
    openrouter_net.answer(chat_answer("Hi there."))
    assert openrouter.complete(PAYLOAD, TEST_KEY) == Answer(text="Hi there.")
    (request,) = openrouter_net.requests
    assert request.get_method() == "POST"
    assert request.get_header("Content-type") == "application/json"
    assert openrouter_net.bodies == [PAYLOAD]


def test_tool_calls_without_ids_or_with_parsed_arguments_are_kept():
    body = {
        "choices": [
            {
                "message": {
                    "content": None,
                    "tool_calls": [
                        {"function": {"name": "open_deal", "arguments": {"id": 4}}},
                        {"id": "x", "function": {"name": "get_pipeline"}},
                    ],
                }
            }
        ]
    }
    reply = openrouter.reply_from(body)
    assert isinstance(reply, ToolsAsked)
    assert [(c.id, c.name, c.arguments) for c in reply.calls] == [
        ("call_0", "open_deal", '{"id": 4}'),
        ("x", "get_pipeline", "{}"),
    ]
    assert reply.text == ""


@pytest.mark.parametrize(
    "body",
    [None, [], {"error": "Overloaded"}, error_body(500, "x"), {"choices": [{}]}, {"choices": None}],
)
def test_a_body_with_no_answer_is_the_copilot_not_answering(body):
    with pytest.raises(CopilotError) as caught:
        openrouter.reply_from(body)
    assert (caught.value.status, caught.value.message) == (502, openrouter.NOT_ANSWERING)
