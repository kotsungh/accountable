from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import inspect

from backend import db
from backend.crm import tables
from backend.users import users


def test_migrations_build_exactly_the_shared_metadata(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{(tmp_path / 'empty.db').as_posix()}")
    db.dispose_engine()
    assert db.upgrade() is True
    with db.get_engine().connect() as conn:
        context = MigrationContext.configure(
            conn, opts={"compare_type": True, "render_as_batch": True}
        )
        assert compare_metadata(context, tables.metadata) == []
        assert set(inspect(conn).get_table_names()) >= {
            "organizations",
            "contacts",
            "deals",
            "activities",
            "users",
        }
        assert {c["name"] for c in inspect(conn).get_columns("users")} == {
            "id",
            "auth_id",
            "email",
            "name",
            "created_at",
            "updated_at",
        }
    assert users.metadata is tables.metadata
    db.dispose_engine()


def test_upgrade_twice_changes_nothing(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{(tmp_path / 'twice.db').as_posix()}")
    db.dispose_engine()
    assert db.upgrade() is True
    assert db.upgrade() is False
    db.dispose_engine()


def test_revision_ids_are_numbered_in_order():
    script = ScriptDirectory.from_config(db._alembic_config())
    revisions = list(reversed(list(script.walk_revisions())))
    assert revisions, "there should be at least one migration"
    for number, revision in enumerate(revisions, start=1):
        assert revision.revision == f"{number:04d}"
        expected_down = None if number == 1 else f"{number - 1:04d}"
        assert revision.down_revision == expected_down
