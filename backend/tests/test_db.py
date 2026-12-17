import pytest
from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import func, insert, select

from backend import clock, db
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
