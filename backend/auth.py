"""Checking sign-in tokens, and the signed-in person every route gets.

Supabase Auth signs each token with a private key. The server checks it against Supabase's public
signing keys, which it fetches the first time it needs them and keeps, so checking a token adds
no request to Supabase. With the test sign-in (ACCOUNTABLE_TEST_SIGN_IN=1), it trusts the test
sign-in's own key instead. The person always comes from the token, never from the request.
"""

import json
import time
import urllib.request
from typing import Annotated, Any

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from backend import settings, test_sign_in, users
from backend.db import Conn

SIGN_IN_REQUIRED = "Sign in to continue."
UNREACHABLE = "Can't reach the sign-in service. Try again in a moment."
AUDIENCE = "authenticated"
ALGORITHMS = ["ES256", "RS256"]
# A token signed by a key we haven't seen fetches the keys again, at most this often, in case
# Supabase has rotated them.
REFETCH_SECONDS = 60

_key_sets: dict[str, tuple[float, jwt.PyJWKSet]] = {}


class SignInRequired(HTTPException):
    def __init__(self) -> None:
        super().__init__(401, SIGN_IN_REQUIRED, headers={"WWW-Authenticate": "Bearer"})


def supabase_issuer() -> str:
    return f"{settings.supabase_url()}/auth/v1"


def fetch_jwks(url: str) -> dict[str, Any]:
    """Supabase's public signing keys. The unit tests replace this, so none reaches the network."""
    with urllib.request.urlopen(url, timeout=10) as response:
        return json.load(response)


def _supabase_key(kid: str | None) -> Any:
    url = f"{supabase_issuer()}/.well-known/jwks.json"
    fetched_at, key_set = _key_sets.get(url, (0.0, None))
    known = key_set is not None and any(k.key_id == kid for k in key_set.keys)
    if not known and time.monotonic() - fetched_at > REFETCH_SECONDS:
        try:
            key_set = jwt.PyJWKSet.from_dict(fetch_jwks(url))
        except (OSError, ValueError, jwt.PyJWTError) as error:
            raise HTTPException(503, UNREACHABLE) from error
        _key_sets[url] = (time.monotonic(), key_set)
    for key in key_set.keys if key_set is not None else []:
        if key.key_id == kid:
            return key.key
    raise SignInRequired()


def forget_keys() -> None:
    """Fetch the signing keys again next time. For tests."""
    _key_sets.clear()


def check_token(token: str) -> dict[str, Any]:
    """The token's claims, if it's good: signed by the right key, for this project, not expired."""
    try:
        if settings.test_sign_in():
            key, issuer = test_sign_in.public_key(), test_sign_in.ISSUER
        else:
            if not settings.supabase_url():
                raise SignInRequired()
            key, issuer = _supabase_key(jwt.get_unverified_header(token).get("kid")), None
        return jwt.decode(
            token,
            key,
            algorithms=ALGORITHMS,
            audience=AUDIENCE,
            issuer=issuer or supabase_issuer(),
            options={"require": ["exp", "sub", "iss", "aud"]},
        )
    except jwt.PyJWTError as error:
        raise SignInRequired() from error


def _bearer_token(request: Request) -> str:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise SignInRequired()
    return token.strip()


def token_claims(request: Request) -> dict[str, Any]:
    """The FastAPI dependency that checks the request's token. It runs before any connection opens."""
    return check_token(_bearer_token(request))


Claims = Annotated[dict[str, Any], Depends(token_claims)]


def name_in(claims: dict[str, Any]) -> str:
    """The person's name, from the token alone."""
    metadata = claims.get("user_metadata") or {}
    display_name = metadata.get("display_name") if isinstance(metadata, dict) else None
    return users.name_from(str(claims.get("email") or ""), display_name)


def current_person(claims: Claims, conn: Conn) -> users.Person:
    """The signed-in person, added to the users table or brought up to date from the token."""
    email = str(claims.get("email") or "")
    return users.remember(conn, str(claims["sub"]), email, name_in(claims))


def signed_in_name(claims: Claims) -> str:
    """The signed-in person's name, for routes that don't open a database connection."""
    return name_in(claims)


SignedInName = Annotated[str, Depends(signed_in_name)]


CurrentPerson = Annotated[users.Person, Depends(current_person)]

# Every router under /api is included with this, so a new route needs sign-in with nothing more.
SIGNED_IN = [Depends(current_person)]


class Me(BaseModel):
    name: str
    initials: str
    email: str


router = APIRouter(tags=["sign-in"])


@router.get("/me", response_model=Me)
def me(person: CurrentPerson):
    """The signed-in person: their name, initials and email."""
    return {"name": person.name, "initials": person.initials, "email": person.email}
