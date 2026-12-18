"""Shared fixtures.

A migrated database is made once per test run, then copied fresh for each test. With a
DATABASE_URL that isn't SQLite (such as Postgres later), the tests use that database instead
and empty its tables before each test.
"""

import os
import shutil
from datetime import datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete

from backend import clock, db

# The fixed moment every test starts at: Wednesday, June 17, 2026, 10:00 local time.
FIXED_NOW = datetime(2026, 6, 17, 10, 0)

_EXTERNAL_URL = os.environ.get("DATABASE_URL")
_USE_EXTERNAL = bool(_EXTERNAL_URL) and not _EXTERNAL_URL.startswith("sqlite")


@pytest.fixture(scope="session")
def template_db(tmp_path_factory):
    """A database with every migration applied, made once."""
    if _USE_EXTERNAL:
        db.upgrade()
        return None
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
    """A fresh, migrated, empty database for each test."""
    if _USE_EXTERNAL:
        from backend.crm.tables import activities, contacts, deals, organizations

        with db.get_engine().begin() as conn:
            for table in (activities, deals, contacts, organizations):
                conn.execute(delete(table))
        yield _EXTERNAL_URL
        return
    path = tmp_path / "accountable.db"
    shutil.copy(template_db, path)
    url = f"sqlite:///{path.as_posix()}"
    monkeypatch.setenv("DATABASE_URL", url)
    monkeypatch.delenv("ACCOUNTABLE_TEST_MODE", raising=False)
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


@pytest.fixture
def client(database):
    from backend.main import create_app

    with TestClient(create_app()) as test_client:
        yield test_client


@pytest.fixture
def conn(database):
    """A connection in a transaction, for tests that call rules and queries directly. Commits at the end."""
    with db.get_engine().begin() as connection:
        yield connection


class Api:
    """Short ways to make records and read them through the API."""

    def __init__(self, client):
        self.client = client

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
