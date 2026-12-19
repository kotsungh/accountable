"""The test sign-in: the backend stands in for Supabase Auth, for the end-to-end tests and ui-check.

`main.py` mounts it only when ACCOUNTABLE_TEST_SIGN_IN=1, and then refuses to start on Postgres,
so it can never reach the team's data. It answers the few Supabase Auth requests the sign-in
screen makes: sign in, renew, who am I and sign out. Its tokens are signed with a key it makes
each time the backend starts, which `auth.py` then trusts instead of Supabase's keys.
"""

import secrets
import time
from dataclasses import dataclass
from functools import cache
from typing import Any

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response

ISSUER = "accountable-test-sign-in"
KEY_ID = "accountable-test-sign-in"
# Written in the repo on purpose: it opens nothing but a test database.
PASSWORD = "test-sign-in"
PUBLISHABLE_KEY = "accountable-test-sign-in"
TOKEN_SECONDS = 3600
REFUSES_POSTGRES = (
    "The test sign-in refuses to start on Postgres, so it can never reach the team's data. "
    "Unset DATABASE_URL, or turn off ACCOUNTABLE_TEST_SIGN_IN."
)


@dataclass(frozen=True)
class TestPerson:
    id: str
    email: str
    name: str


PEOPLE = {
    person.email: person
    for person in (
        TestPerson("5f0c6a52-1d1e-4c0e-9a51-6a1f4b2d0a01", "alex@tester.example", "Alex Tester"),
        TestPerson("5f0c6a52-1d1e-4c0e-9a51-6a1f4b2d0a02", "sam@tester.example", "Sam Tester"),
    )
}

# Refresh tokens handed out since the backend started, and whose they are.
_refresh_tokens: dict[str, str] = {}


@cache
def _private_key() -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(ec.SECP256R1())


def public_key() -> ec.EllipticCurvePublicKey:
    return _private_key().public_key()


def _user(person: TestPerson) -> dict[str, Any]:
    return {
        "id": person.id,
        "aud": "authenticated",
        "role": "authenticated",
        "email": person.email,
        "user_metadata": {"display_name": person.name},
        "app_metadata": {"provider": "email", "providers": ["email"]},
        "created_at": "2026-01-01T00:00:00Z",
    }


def make_token(person: TestPerson) -> str:
    now = int(time.time())
    claims = {
        "iss": ISSUER,
        "aud": "authenticated",
        "sub": person.id,
        "email": person.email,
        "role": "authenticated",
        "user_metadata": {"display_name": person.name},
        "iat": now,
        "exp": now + TOKEN_SECONDS,
    }
    return jwt.encode(claims, _private_key(), algorithm="ES256", headers={"kid": KEY_ID})


def _session(person: TestPerson) -> dict[str, Any]:
    refresh_token = secrets.token_urlsafe(24)
    _refresh_tokens[refresh_token] = person.email
    return {
        "access_token": make_token(person),
        "token_type": "bearer",
        "expires_in": TOKEN_SECONDS,
        "expires_at": int(time.time()) + TOKEN_SECONDS,
        "refresh_token": refresh_token,
        "user": _user(person),
    }


def _refused(status: int, code: str, message: str) -> JSONResponse:
    """An error shaped as Supabase Auth's are, so the sign-in screen reads it the same way."""
    return JSONResponse(
        status_code=status,
        content={"code": code, "msg": message},
        headers={"X-Supabase-Api-Version": "2024-01-01"},
    )


def _person_from_token(request: Request) -> TestPerson | None:
    token = request.headers.get("authorization", "").removeprefix("Bearer ").strip()
    try:
        claims = jwt.decode(token, public_key(), algorithms=["ES256"], audience="authenticated")
    except jwt.PyJWTError:
        return None
    return PEOPLE.get(claims.get("email", ""))


router = APIRouter(prefix="/test-sign-in/auth/v1", tags=["test sign-in"])


@router.post("/token")
async def token(request: Request, grant_type: str):
    try:
        body = await request.json()
    except ValueError:
        body = {}
    if not isinstance(body, dict):
        body = {}
    if grant_type == "password":
        person = PEOPLE.get(str(body.get("email", "")).strip().lower())
        if person is None or body.get("password") != PASSWORD:
            return _refused(400, "invalid_credentials", "Invalid login credentials")
        return _session(person)
    if grant_type == "refresh_token":
        email = _refresh_tokens.pop(str(body.get("refresh_token", "")), None)
        if email is None:
            return _refused(400, "refresh_token_not_found", "Invalid Refresh Token")
        return _session(PEOPLE[email])
    return _refused(400, "validation_failed", "Unsupported grant type")


@router.get("/user")
def user(request: Request):
    person = _person_from_token(request)
    if person is None:
        return _refused(401, "bad_jwt", "Invalid token")
    return _user(person)


@router.post("/logout")
def logout(request: Request):
    person = _person_from_token(request)
    if person is not None:
        for refresh_token, email in list(_refresh_tokens.items()):
            if email == person.email:
                del _refresh_tokens[refresh_token]
    return Response(status_code=204)


def check_database(database_url: str) -> None:
    if database_url.startswith("postgresql"):
        raise RuntimeError(REFUSES_POSTGRES)
