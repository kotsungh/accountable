from fastapi.testclient import TestClient

from backend.main import create_app


def test_the_reset_endpoint_is_missing_outside_test_mode(client):
    assert client.post("/api/test/reset").status_code == 404
    assert client.post("/api/test/reset?size=large").status_code == 404


def test_in_test_mode_it_resets_the_data(api, monkeypatch):
    api.org("Our own company")
    monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
    with TestClient(create_app()) as client:
        assert client.post("/api/test/reset").status_code == 200
        assert len(client.get("/api/organizations").json()) == 15
        assert client.post("/api/test/reset?size=large").status_code == 200
        assert len(client.get("/api/organizations").json()) == 3_000
        assert client.post("/api/test/reset?size=huge").status_code == 422
