import re
import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from sqlalchemy import func, select

from backend import auth, db
from backend.crm.tables import activities, contacts, deals, organizations
from backend.tests.conftest import SUPABASE_URL, bearer, jwks_for_tests, make_token

# The routes that need no token: the health check and where the browser signs in.
OPEN_ROUTES = {"/api/health", "/api/sign-in-config"}


def _signed_in_routes(app) -> list[tuple[str, str]]:
    """Every route under /api but the open ones, with each record id filled in, from the schema."""
    routes = [("GET", "/api/no-such-address"), ("POST", "/api/no/such/address")]
    for path, operations in app.openapi()["paths"].items():
        if path.startswith("/api") and path not in OPEN_ROUTES:
            filled = re.sub(r"\{[^}]+\}", "1", path)
            routes.extend((method.upper(), filled) for method in operations)
    return routes


def _counts() -> list[int]:
    with db.get_engine().connect() as conn:
        return [
            conn.execute(select(func.count()).select_from(table)).scalar_one()
            for table in (organizations, contacts, deals, activities)
        ]


def _other_key() -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(ec.SECP256R1())


BAD_TOKENS = {
    "no token": {},
    "not a bearer token": {"Authorization": "Basic YWxleDpzZWNyZXQ="},
    "an empty token": {"Authorization": "Bearer "},
    "a token that isn't one": bearer("not-a-token"),
    "an expired token": bearer(make_token(exp=int(time.time()) - 60)),
    "a token signed by another key": bearer(make_token(key=_other_key())),
    "a token for another project": bearer(make_token(iss="https://other.supabase.example/auth/v1")),
    "a token for another audience": bearer(make_token(aud="anon")),
}


@pytest.mark.parametrize("headers", BAD_TOKENS.values(), ids=BAD_TOKENS.keys())
def test_every_route_refuses_without_a_good_token_and_changes_nothing(api, signed_out, headers):
    org = api.org("Harbour Logistics")
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"], contact_id=contact["id"])
    api.activity(deal_id=deal["id"])
    before = _counts()

    routes = _signed_in_routes(signed_out.app)
    assert len(routes) > 20
    for method, path in routes:
        response = signed_out.request(method, path, headers=headers, json={"name": "Changed"})
        assert response.status_code == 401, (method, path, response.text)
        assert response.json() == {"detail": "Sign in to continue."}
    assert _counts() == before
    assert api.get(f"/organizations/{org['id']}")["name"] == "Harbour Logistics"


def test_the_open_routes_answer_without_a_token(signed_out):
    assert signed_out.get("/api/health").json() == {"status": "ok"}
    assert signed_out.get("/api/sign-in-config").json() == {
        "url": SUPABASE_URL,
        "publishable_key": "sb_publishable_unit_tests",
    }


def test_an_unknown_api_address_is_refused_signed_out_and_missing_signed_in(client, signed_out):
    assert signed_out.get("/api/nothing-here").status_code == 401
    assert signed_out.post("/api/nothing/here").status_code == 401
    assert client.get("/api/nothing-here").status_code == 404
    assert client.delete("/api/nothing/here").status_code == 404


def test_a_bad_body_from_someone_signed_out_gets_401_not_422(signed_out):
    assert signed_out.post("/api/organizations", json={}).status_code == 401


def test_the_signing_keys_are_fetched_once_and_kept(signed_out, monkeypatch):
    fetches = []
    monkeypatch.setattr(auth, "fetch_jwks", lambda url: fetches.append(url) or jwks_for_tests())
    for _ in range(3):
        assert signed_out.get("/api/me", headers=bearer(make_token())).status_code == 200
    assert fetches == [f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"]


def test_an_unknown_key_fetches_the_keys_again_at_most_once_a_minute(signed_out, monkeypatch):
    fetches = []
    monkeypatch.setattr(auth, "fetch_jwks", lambda url: fetches.append(url) or jwks_for_tests())
    unknown = bearer(make_token(kid="rotated"))
    assert signed_out.get("/api/me", headers=bearer(make_token())).status_code == 200
    assert signed_out.get("/api/me", headers=unknown).status_code == 401
    assert signed_out.get("/api/me", headers=unknown).status_code == 401
    assert len(fetches) == 1

    # A minute and more later.
    for url, (fetched_at, keys) in auth._key_sets.items():
        auth._key_sets[url] = (fetched_at - auth.REFETCH_SECONDS - 1, keys)
    assert signed_out.get("/api/me", headers=unknown).status_code == 401
    assert len(fetches) == 2


def test_when_supabase_cant_be_reached_for_the_keys_it_says_so(signed_out, monkeypatch):
    def unreachable(_url):
        raise OSError("offline")

    monkeypatch.setattr(auth, "fetch_jwks", unreachable)
    response = signed_out.get("/api/me", headers=bearer(make_token()))
    assert response.status_code == 503


def test_without_supabase_settings_every_token_is_refused(signed_out, monkeypatch):
    monkeypatch.delenv("SUPABASE_URL")
    assert signed_out.get("/api/me", headers=bearer(make_token())).status_code == 401


def test_a_token_needs_a_subject(signed_out):
    token = jwt.encode(
        {"iss": f"{SUPABASE_URL}/auth/v1", "aud": "authenticated", "exp": int(time.time()) + 60},
        _other_key(),
        algorithm="ES256",
    )
    assert signed_out.get("/api/me", headers=bearer(token)).status_code == 401
