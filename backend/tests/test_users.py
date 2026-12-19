import pytest
from sqlalchemy import select

from backend import db
from backend.tests.conftest import TEST_PERSON, bearer, make_token
from backend.users import initials_of, name_from, users


@pytest.mark.parametrize(
    ("email", "display_name", "name"),
    [
        ("maria.lopez@harbour.example", "Maria Lopez", "Maria Lopez"),
        ("maria.lopez@harbour.example", "  Maria Lopez  ", "Maria Lopez"),
        ("maria.lopez@harbour.example", None, "maria.lopez"),
        ("maria.lopez@harbour.example", "   ", "maria.lopez"),
        ("maria.lopez@harbour.example", 42, "maria.lopez"),
    ],
)
def test_the_name_is_the_display_name_or_else_the_start_of_the_email(email, display_name, name):
    assert name_from(email, display_name) == name


@pytest.mark.parametrize(
    ("name", "initials"),
    [
        ("Maria Lopez", "ML"),
        ("maria.lopez", "ML"),
        ("Ana María de la Cruz", "AC"),
        ("jean-luc_picard", "JP"),
        ("Cher", "C"),
        ("émile zola", "ÉZ"),
        ("", "?"),
    ],
)
def test_initials_are_the_first_letters_of_the_first_and_last_words(name, initials):
    assert initials_of(name) == initials


def _people() -> list[tuple[str, str, str]]:
    with db.get_engine().connect() as conn:
        rows = conn.execute(select(users.c.auth_id, users.c.email, users.c.name)).all()
    return [tuple(row) for row in rows]


def test_me_is_the_signed_in_person(client):
    assert client.get("/api/me").json() == {
        "name": "Robin Unit",
        "initials": "RU",
        "email": TEST_PERSON["email"],
    }


def test_without_a_display_name_me_uses_the_email(signed_out):
    token = make_token("user-maria", "maria.lopez@harbour.example", None)
    assert signed_out.get("/api/me", headers=bearer(token)).json() == {
        "name": "maria.lopez",
        "initials": "ML",
        "email": "maria.lopez@harbour.example",
    }


def test_a_person_appears_the_first_time_they_use_accountable(signed_out):
    assert _people() == []
    signed_out.get("/api/organizations", headers=bearer(make_token()))
    signed_out.get("/api/organizations", headers=bearer(make_token()))
    assert _people() == [(TEST_PERSON["auth_id"], TEST_PERSON["email"], "Robin Unit")]


def test_the_table_follows_a_changed_name_or_email(signed_out):
    signed_out.get("/api/me", headers=bearer(make_token("user-1", "sam@old.example", "Sam")))
    renamed = make_token("user-1", "sam@new.example", "Sam Okafor")
    assert signed_out.get("/api/me", headers=bearer(renamed)).json()["name"] == "Sam Okafor"
    assert _people() == [("user-1", "sam@new.example", "Sam Okafor")]


def test_two_people_are_two_rows(api):
    api.get("/me")
    api.as_person("Sam Okafor").get("/me")
    assert sorted(name for _, _, name in _people()) == ["Robin Unit", "Sam Okafor"]
