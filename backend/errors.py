"""Errors in plain words, shared by every area.

Bad input gets a 422 with a message for each field:
    {"detail": "Check the highlighted fields", "errors": {"name": "Enter a name"}}
"""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

GENERAL_MESSAGE = "Check the highlighted fields"
FALLBACK_MESSAGE = "Check this field"


class FieldError(Exception):
    """A field the route itself found to be wrong, such as an organization that doesn't exist."""

    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field
        self.message = message


def field_errors_response(errors: dict[str, str]) -> JSONResponse:
    return JSONResponse(status_code=422, content={"detail": GENERAL_MESSAGE, "errors": errors})


def install(app: FastAPI, field_messages: dict[str, str]) -> None:
    @app.exception_handler(RequestValidationError)
    async def on_validation_error(_request: Request, exc: RequestValidationError):
        errors: dict[str, str] = {}
        for error in exc.errors():
            loc = [part for part in error.get("loc", ()) if part != "body"]
            field = str(loc[0]) if loc else "record"
            if error.get("type") == "plain":
                message = error["msg"]
            else:
                message = field_messages.get(field, FALLBACK_MESSAGE)
            errors.setdefault(field, message)
        return field_errors_response(errors)

    @app.exception_handler(FieldError)
    async def on_field_error(_request: Request, exc: FieldError):
        return field_errors_response({exc.field: exc.message})
