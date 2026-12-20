"""Shared fixtures.

The tests always use SQLite: a migrated database is made once per test run, then copied fresh
for each test. They never use an outside DATABASE_URL, which could be the team's data.

Sign-in: a signing key is made once per run, and stands in for Supabase's keys, so no test
reaches the network. `client` and `api` are signed in as a test person. `api.as_person(...)`
signs in as someone else, and `signed_out` is a client with no token.
"""

import shutil
import time
from datetime import datetime
from functools import cache
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm

from backend import auth, clock, db

# The fixed moment every test starts at: Wednesday, June 17, 2026, 10:00 local time.
FIXED_NOW = datetime(2026, 6, 17, 10, 0)

SUPABASE_URL = "https://unit-tests.supabase.example"
PUBLISHABLE_KEY = "sb_publishable_unit_tests"
TEST_KEY_ID = "unit-tests"
# The person `client` and `api` are signed in as.
TEST_PERSON = {"auth_id": "user-robin", "email": "robin.unit@tester.example", "name": "Robin Unit"}

# Settings the tests must never take from the computer they run on.
_OUTSIDE_SETTINGS = (
    "DATABASE_URL",
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "ACCOUNTABLE_TEST_MODE",
    "ACCOUNTABLE_TEST_SIGN_IN",
    "ACCOUNTABLE_FRONTEND_DIST",
    "OPENROUTER_API_KEY",
    "OPENROUTER_MODEL",
)


@cache
def signing_key() -> ec.EllipticCurvePrivateKey:
    """The tests' own signing key, made once per run."""
    return ec.generate_private_key(ec.SECP256R1())


def jwks_for_tests() -> dict[str, Any]:
    jwk = ECAlgorithm.to_jwk(signing_key().public_key(), as_dict=True)
    return {"keys": [{**jwk, "kid": TEST_KEY_ID, "alg": "ES256", "use": "sig"}]}


def make_token(
    auth_id: str = TEST_PERSON["auth_id"],
    email: str = TEST_PERSON["email"],
    name: str | None = TEST_PERSON["name"],
    *,
    key: Any = None,
    kid: str = TEST_KEY_ID,
    **claims: Any,
) -> str:
    """A token as Supabase would sign it. Any claim can be changed, such as exp or iss."""
    now = int(time.time())
    body = {
        "iss": f"{SUPABASE_URL}/auth/v1",
        "aud": "authenticated",
        "sub": auth_id,
        "email": email,
        "role": "authenticated",
        "user_metadata": {"display_name": name} if name else {},
        "iat": now,
        "exp": now + 3600,
        **claims,
    }
    return jwt.encode(body, key or signing_key(), algorithm="ES256", headers={"kid": kid})


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="session")
def template_db(tmp_path_factory):
    """A database with every migration applied, made once."""
    path = tmp_path_factory.mktemp("template") / "template.db"
    mp = pytest.MonkeyPatch()
    mp.setenv("DATABASE_URL", f"sqlite:///{path.as_posix()}")
    db.upgrade()
    db.dispose_engine()  # Closing the last connection writes the WAL back into the file.
    mp.undo()
    assert not path.with_name(path.name + "-wal").exists()
    return path


@pytest.fixture(autouse=True)
def database(template_db, tmp_path, monkeypatch):
    """A fresh, migrated, empty database for each test, and settings of the tests' own."""
    for name in _OUTSIDE_SETTINGS:
        monkeypatch.delenv(name, raising=False)
    path = tmp_path / "accountable.db"
    shutil.copy(template_db, path)
    url = f"sqlite:///{path.as_posix()}"
    monkeypatch.setenv("DATABASE_URL", url)
    monkeypatch.setenv("SUPABASE_URL", SUPABASE_URL)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", PUBLISHABLE_KEY)
    monkeypatch.setenv("ACCOUNTABLE_FRONTEND_DIST", str(tmp_path / "no-frontend"))
    monkeypatch.setattr(auth, "fetch_jwks", lambda _url: jwks_for_tests())
    auth.forget_keys()
    db.dispose_engine()
    yield url
    db.dispose_engine()


class Clock:
    """Sets the app's clock. Every test starts at FIXED_NOW."""

    def set(self, value: datetime) -> None:
        clock.set_now(value)

    def now(self) -> datetime:
        return clock.now()

    def today(self):
        return clock.today()


@pytest.fixture(autouse=True)
def fixed_clock():
    clock.set_now(FIXED_NOW)
    yield Clock()
    clock.set_now(None)


def signed_in_client(app, token: str | None = None) -> TestClient:
    """A client for the app, signed in as the test person or with the token given."""
    return TestClient(app, headers=bearer(token or make_token()))


@pytest.fixture
def new_client(database):
    """Makes a signed-in client for a new app, for tests that start the app themselves."""
    from backend.main import create_app

    return lambda: signed_in_client(create_app())


@pytest.fixture
def client(new_client):
    with new_client() as test_client:
        yield test_client


@pytest.fixture
def signed_out(client):
    """A client for the same app with no token."""
    return TestClient(client.app)


@pytest.fixture
def conn(database):
    """A connection in a transaction, for tests that call rules and queries directly. Commits at the end."""
    with db.get_engine().begin() as connection:
        yield connection


class Api:
    """Short ways to make records and read them through the API."""

    def __init__(self, client):
        self.client = client

    def as_person(self, name: str, email: str | None = None, auth_id: str | None = None) -> "Api":
        """The same API, signed in as someone else."""
        slug = name.lower().replace(" ", ".")
        token = make_token(auth_id or f"user-{slug}", email or f"{slug}@tester.example", name)
        return Api(signed_in_client(self.client.app, token))

    def ok(self, response, status=200):
        assert response.status_code == status, response.text
        return response.json() if response.content else None

    def get(self, path: str):
        return self.ok(self.client.get(f"/api{path}"))

    def org(self, name="Harbour Logistics", **values) -> dict:
        return self.ok(self.client.post("/api/organizations", json={"name": name, **values}), 201)

    def contact(self, name="Maria Lopez", **values) -> dict:
        return self.ok(self.client.post("/api/contacts", json={"name": name, **values}), 201)

    def deal(
        self, organization_id: int, name="Support renewal", value_cents=4_800_000, **values
    ) -> dict:
        body = {
            "name": name,
            "organization_id": organization_id,
            "value_cents": value_cents,
            **values,
        }
        return self.ok(self.client.post("/api/deals", json=body), 201)

    def activity(self, description="Called about the renewal", kind="call", **values) -> dict:
        body = {"kind": kind, "description": description, **values}
        return self.ok(self.client.post("/api/activities", json=body), 201)

    def move(
        self, deal_id: int, stage: str, index: int | None = None, lost_reason: str | None = None
    ) -> dict:
        body: dict = {"stage": stage}
        if index is not None:
            body["index"] = index
        if lost_reason is not None:
            body["lost_reason"] = lost_reason
        return self.ok(self.client.post(f"/api/deals/{deal_id}/move", json=body))

    def deal_now(self, deal_id: int) -> dict:
        return self.get(f"/deals/{deal_id}")

    def column(self, stage: str) -> list[str]:
        board = self.get("/pipeline")
        return [d["name"] for c in board["columns"] if c["stage"] == stage for d in c["deals"]]

    def timeline(self, kind: str, record_id: int) -> list[dict]:
        return self.get(f"/{kind}/{record_id}/timeline")


@pytest.fixture
def api(client) -> Api:
    return Api(client)
