import io

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from backend import db, seed
from backend.crm.tables import deals, organizations
from backend.main import create_app


class FakeTerminal(io.StringIO):
    def isatty(self) -> bool:
        return True


def _count(table=organizations) -> int:
    with db.get_engine().connect() as conn:
        return conn.execute(select(func.count()).select_from(table)).scalar_one()


@pytest.fixture
def changed(api):
    """A database whose data has been changed: one organization of our own."""
    api.org("Our own company")
    return api


def test_a_new_database_is_filled_on_start(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{(tmp_path / 'new.db').as_posix()}")
    db.dispose_engine()
    with TestClient(create_app()) as client:
        assert len(client.get("/api/organizations").json()) == 15
        assert len(client.get("/api/deals").json()) == 35


def test_an_existing_database_is_left_alone_on_start(changed):
    with TestClient(create_app()) as client:
        assert [o["name"] for o in client.get("/api/organizations").json()] == ["Our own company"]


def test_an_emptied_database_stays_empty_on_start(client):
    assert client.get("/api/organizations").json() == []
    with TestClient(create_app()) as again:
        assert again.get("/api/organizations").json() == []


def test_without_yes_nothing_changes(changed):
    for answer in ["no\n", "\n", "y\n", "YES please\n", ""]:
        out = io.StringIO()
        assert seed.main([], stdin=FakeTerminal(answer), stdout=out) == 0
        assert seed.PROMPT.strip() in out.getvalue()
        assert "Nothing was changed." in out.getvalue()
        assert _count() == 1


def test_yes_resets_to_the_sample_data(changed):
    out = io.StringIO()
    assert seed.main([], stdin=FakeTerminal(" Yes \n"), stdout=out) == 0
    assert _count() == 15 and _count(deals) == 35


def test_with_no_terminal_it_stops_and_changes_nothing(changed):
    out = io.StringIO()
    assert seed.main([], stdin=io.StringIO("yes\n"), stdout=out) == 1
    assert "npm run seed -- --yes" in out.getvalue()
    assert _count() == 1


def test_dash_dash_yes_resets_without_asking(changed):
    out = io.StringIO()
    assert seed.main(["--yes"], stdin=io.StringIO(""), stdout=out) == 0
    assert seed.PROMPT.strip() not in out.getvalue()
    assert _count() == 15


def test_upgrade_runs_before_anything_is_replaced(changed, monkeypatch):
    order = []
    real_upgrade, real_reset = db.upgrade, seed.reset_data
    monkeypatch.setattr(db, "upgrade", lambda: order.append("upgrade") or real_upgrade())
    monkeypatch.setattr(
        seed,
        "reset_data",
        lambda conn, size="small": order.append("reset") or real_reset(conn, size),
    )
    seed.main(["--yes"], stdin=io.StringIO(""), stdout=io.StringIO())
    assert order == ["upgrade", "reset"]


def test_upgrade_runs_even_when_the_answer_is_no(changed, monkeypatch):
    calls = []
    monkeypatch.setattr(db, "upgrade", lambda: calls.append("upgrade"))
    seed.main([], stdin=FakeTerminal("no\n"), stdout=io.StringIO())
    assert calls == ["upgrade"]


def test_seed_works_on_a_database_with_no_tables(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{(tmp_path / 'bare.db').as_posix()}")
    db.dispose_engine()
    assert seed.main(["--yes"], stdin=io.StringIO(""), stdout=io.StringIO()) == 0
    assert _count() == 15
