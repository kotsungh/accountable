import pytest
from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import func, insert, select

from backend import clock, db, settings
from backend.crm.tables import organizations


def test_sqlite_connections_have_foreign_keys_on():
    with db.get_engine().connect() as conn:
        assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1


def _count() -> int:
    with db.get_engine().connect() as conn:
        return conn.execute(select(func.count()).select_from(organizations)).scalar_one()


def _app() -> FastAPI:
    router = APIRouter()

    @router.post("/half-done")
    def half_done(conn: db.Conn):
        now = clock.utc_now()
        conn.execute(insert(organizations).values(name="Half done", created_at=now, updated_at=now))
        raise HTTPException(500, "Something went wrong after the insert")

    @router.post("/done")
    def done(conn: db.Conn):
        now = clock.utc_now()
        conn.execute(insert(organizations).values(name="Done", created_at=now, updated_at=now))
        return {"ok": True}

    app = FastAPI()
    app.include_router(router)
    return app


def test_a_request_that_fails_saves_nothing():
    with TestClient(_app(), raise_server_exceptions=False) as client:
        assert client.post("/half-done").status_code == 500
    assert _count() == 0


def test_a_request_that_succeeds_is_saved_before_the_response():
    with TestClient(_app()) as client:
        assert client.post("/done").status_code == 200
        assert _count() == 1


def test_get_connection_rolls_back_on_error():
    generator = db.get_connection()
    conn = next(generator)
    now = clock.utc_now()
    conn.execute(insert(organizations).values(name="Rolled back", created_at=now, updated_at=now))
    with pytest.raises(RuntimeError):
        generator.throw(RuntimeError("boom"))
    assert _count() == 0


def test_sqlite_lower_handles_every_letter_as_postgres_does():
    with db.get_engine().connect() as conn:
        assert conn.execute(select(func.lower("ÉMILE Ørsted ÇA"))).scalar_one() == "émile ørsted ça"
        assert conn.execute(select(func.lower(None))).scalar_one() is None


@pytest.mark.parametrize(
    "url",
    [
        "postgresql://postgres.abc:pw@aws-0-eu-west-1.pooler.supabase.com:5432/postgres",
        "postgres://postgres.abc:pw@aws-0-eu-west-1.pooler.supabase.com:5432/postgres",
    ],
)
def test_the_postgres_address_supabase_gives_is_used_with_psycopg(monkeypatch, url):
    monkeypatch.setenv("DATABASE_URL", url)
    assert settings.is_postgres()
    assert settings.sqlite_path() is None
    engine = db.make_engine(settings.database_url())  # Makes no connection yet.
    assert engine.dialect.name == "postgresql"
    assert engine.dialect.driver == "psycopg"
    assert engine.url.host == "aws-0-eu-west-1.pooler.supabase.com"
    engine.dispose()


def test_an_empty_database_url_means_the_local_file(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "")
    assert settings.database_url().endswith("/data/accountable.db")
    assert not settings.is_postgres()
