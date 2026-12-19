import pytest
from fastapi.testclient import TestClient

from backend import test_sign_in
from backend.main import create_app

URL = "/api/test-sign-in/auth/v1"


@pytest.fixture
def test_app(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_SIGN_IN", "1")
    monkeypatch.delenv("SUPABASE_URL")
    with TestClient(create_app()) as client:
        yield client


def _sign_in(client, email: str, password: str = test_sign_in.PASSWORD):
    return client.post(
        f"{URL}/token?grant_type=password", json={"email": email, "password": password}
    )


def _bearer(session: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {session['access_token']}"}


@pytest.mark.parametrize(
    ("email", "name", "initials"),
    [("alex@tester.example", "Alex Tester", "AT"), ("sam@tester.example", "Sam Tester", "ST")],
)
def test_alex_and_sam_sign_in_and_use_accountable(test_app, email, name, initials):
    response = _sign_in(test_app, email)
    assert response.status_code == 200
    session = response.json()
    assert session["token_type"] == "bearer"
    assert session["expires_in"] == test_sign_in.TOKEN_SECONDS
    assert session["user"]["email"] == email
    me = test_app.get("/api/me", headers=_bearer(session)).json()
    assert me == {"name": name, "initials": initials, "email": email}
    assert test_app.get(f"{URL}/user", headers=_bearer(session)).json()["email"] == email


def test_the_sign_in_config_points_at_the_test_sign_in(test_app):
    assert test_app.get("/api/sign-in-config").json() == {
        "url": "/api/test-sign-in",
        "publishable_key": test_sign_in.PUBLISHABLE_KEY,
    }


@pytest.mark.parametrize(
    ("email", "password"),
    [
        ("alex@tester.example", "wrong"),
        ("nobody@tester.example", test_sign_in.PASSWORD),
        ("", ""),
    ],
)
def test_a_wrong_email_or_password_is_refused(test_app, email, password):
    response = _sign_in(test_app, email, password)
    assert response.status_code == 400
    assert response.json()["code"] == "invalid_credentials"


def test_a_session_is_renewed_once_per_refresh_token(test_app):
    session = _sign_in(test_app, "alex@tester.example").json()
    renew = f"{URL}/token?grant_type=refresh_token"
    renewed = test_app.post(renew, json={"refresh_token": session["refresh_token"]})
    assert renewed.status_code == 200
    assert test_app.get("/api/me", headers=_bearer(renewed.json())).status_code == 200
    again = test_app.post(renew, json={"refresh_token": session["refresh_token"]})
    assert again.status_code == 400


def test_signing_out_ends_the_refresh_tokens(test_app):
    session = _sign_in(test_app, "sam@tester.example").json()
    assert test_app.post(f"{URL}/logout?scope=global", headers=_bearer(session)).status_code == 204
    renew = f"{URL}/token?grant_type=refresh_token"
    assert test_app.post(renew, json={"refresh_token": session["refresh_token"]}).status_code == 400


def test_who_am_i_refuses_a_bad_token(test_app):
    assert test_app.get(f"{URL}/user", headers={"Authorization": "Bearer nope"}).status_code == 401


def test_an_unknown_grant_or_a_bad_body_is_refused(test_app):
    assert test_app.post(f"{URL}/token?grant_type=magic", json={}).status_code == 400
    bad = test_app.post(f"{URL}/token?grant_type=password", content=b"not json")
    assert bad.status_code == 400


def test_the_test_sign_ins_tokens_are_not_trusted_without_it(client):
    token = test_sign_in.make_token(test_sign_in.PEOPLE["alex@tester.example"])
    assert client.get("/api/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_without_it_its_routes_are_not_there(client):
    assert _sign_in(client, "alex@tester.example").status_code == 404


@pytest.mark.parametrize(
    "url", ["postgresql://user:pw@db.abc.supabase.co:5432/postgres", "postgres://u@h/db"]
)
def test_it_refuses_to_start_on_postgres(monkeypatch, url):
    monkeypatch.setenv("ACCOUNTABLE_TEST_SIGN_IN", "1")
    monkeypatch.setenv("DATABASE_URL", url)
    with pytest.raises(RuntimeError, match="refuses to start on Postgres"):
        create_app()
