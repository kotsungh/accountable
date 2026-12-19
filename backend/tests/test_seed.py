import io

import pytest
from sqlalchemy import func, select

from backend import db, seed
from backend.crm.tables import deals, organizations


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


def test_a_new_database_is_filled_on_start(tmp_path, monkeypatch, new_client):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{(tmp_path / 'new.db').as_posix()}")
    db.dispose_engine()
    with new_client() as client:
        assert len(client.get("/api/organizations").json()) == 15
        assert len(client.get("/api/deals").json()) == 35


def test_an_existing_database_is_left_alone_on_start(changed, new_client):
    with new_client() as client:
        assert [o["name"] for o in client.get("/api/organizations").json()] == ["Our own company"]


def test_an_emptied_database_stays_empty_on_start(client, new_client):
    assert client.get("/api/organizations").json() == []
    with new_client() as again:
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


HOST = "db.abcdefgh.supabase.co"


@pytest.fixture
def on_postgres(changed, monkeypatch):
    """The seed command as it behaves on the team's Postgres, kept on the test's own SQLite."""
    monkeypatch.setattr(seed, "postgres_host", lambda: HOST)
    return changed


def test_postgres_host_is_the_host_in_database_url(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"postgresql://postgres:secret@{HOST}:5432/postgres")
    assert seed.postgres_host() == HOST


def test_postgres_host_is_none_on_sqlite():
    assert seed.postgres_host() is None


def test_on_postgres_it_names_the_host_and_resets_only_after_it_is_typed(on_postgres):
    out = io.StringIO()
    assert seed.main([], stdin=FakeTerminal(f" {HOST} \n"), stdout=out) == 0
    assert f"all the team's data in {HOST}" in out.getvalue()
    assert "Type the database's host name to continue:" in out.getvalue()
    assert _count() == 15


@pytest.mark.parametrize(
    "answer", ["yes\n", "\n", "DB.ABCDEFGH.SUPABASE.CO\n", "db.abcdefgh\n", ""]
)
def test_on_postgres_any_other_answer_changes_nothing(on_postgres, answer):
    out = io.StringIO()
    assert seed.main([], stdin=FakeTerminal(answer), stdout=out) == 0
    assert "Nothing was changed." in out.getvalue()
    assert _count() == 1


def test_on_postgres_dash_dash_yes_still_asks(on_postgres):
    out = io.StringIO()
    assert seed.main(["--yes"], stdin=FakeTerminal("yes\n"), stdout=out) == 0
    assert "host name" in out.getvalue()
    assert _count() == 1


def test_on_postgres_with_no_terminal_it_stops_even_with_dash_dash_yes(on_postgres):
    out = io.StringIO()
    assert seed.main(["--yes"], stdin=io.StringIO(f"{HOST}\n"), stdout=out) == 1
    assert "always asks for the database's host name" in out.getvalue()
    assert _count() == 1
