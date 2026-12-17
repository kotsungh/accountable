from fastapi.testclient import TestClient

from backend.main import create_app


def test_health_answers(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{(tmp_path / 'health.db').as_posix()}")
    with TestClient(create_app()) as client:
        assert client.get("/api/health").json() == {"status": "ok"}
