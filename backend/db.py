"""The database: the engine, the shared MetaData, the connection every route uses, and migrations."""

from collections.abc import Generator
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Connection, Engine, MetaData, create_engine, event

from backend import settings

# One naming rule for constraints and indexes, so migrations work the same on Postgres.
NAMING_CONVENTION = {
    "ix": "ix_%(column_0_N_label)s",
    "uq": "uq_%(table_name)s_%(column_0_N_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}

metadata = MetaData(naming_convention=NAMING_CONVENTION)

_engine: Engine | None = None
_engine_url: str | None = None


def is_sqlite(url: str) -> bool:
    return url.startswith("sqlite")


def lower_every_letter(value: str | None) -> str | None:
    """Lower case for every letter, as Postgres's `lower` does. SQLite's own changes only A to Z."""
    return value.lower() if isinstance(value, str) else value


def _setup_sqlite(engine: Engine) -> None:
    """The SQLite-only setup, all in one place.

    Foreign keys on and WAL mode for every connection. Python's sqlite3 module is told to leave
    transactions alone, and each transaction starts with BEGIN IMMEDIATE, so two requests that
    both write wait their turn instead of failing. `lower` is replaced, so ignoring case works
    for "É" as it does on Postgres.
    """

    @event.listens_for(engine, "connect")
    def on_connect(dbapi_connection, _record):
        dbapi_connection.isolation_level = None
        dbapi_connection.create_function("lower", 1, lower_every_letter, deterministic=True)
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.execute("PRAGMA journal_mode = WAL")
        cursor.execute("PRAGMA busy_timeout = 30000")
        cursor.close()

    @event.listens_for(engine, "begin")
    def on_begin(conn):
        conn.exec_driver_sql("BEGIN IMMEDIATE")


def make_engine(url: str) -> Engine:
    if is_sqlite(url):
        path = settings.sqlite_path()
        if path is not None:
            path.parent.mkdir(parents=True, exist_ok=True)
        engine = create_engine(url, connect_args={"check_same_thread": False, "timeout": 30})
        _setup_sqlite(engine)
        return engine
    return create_engine(url, pool_pre_ping=True)


def get_engine() -> Engine:
    """The engine for DATABASE_URL, made the first time it's needed and again if the setting changes."""
    global _engine, _engine_url
    url = settings.database_url()
    if _engine is None or _engine_url != url:
        if _engine is not None:
            _engine.dispose()
        _engine = make_engine(url)
        _engine_url = url
    return _engine


def dispose_engine() -> None:
    global _engine, _engine_url
    if _engine is not None:
        _engine.dispose()
    _engine = None
    _engine_url = None


def get_connection() -> Generator[Connection, None, None]:
    """The FastAPI dependency every route uses: one connection in one transaction per request.

    The transaction commits when the route returns, before the response is sent, and rolls back if
    the route raises, so nothing half-done is saved.
    """
    with get_engine().begin() as conn:
        yield conn


Conn = Annotated[Connection, Depends(get_connection, scope="function")]


def _alembic_config():
    from alembic.config import Config

    config = Config()
    config.set_main_option("script_location", str(settings.ROOT / "backend" / "migrations"))
    return config


def current_revision(conn: Connection) -> str | None:
    from alembic.migration import MigrationContext

    return MigrationContext.configure(conn).get_current_revision()


def upgrade() -> bool:
    """Run any migrations the database is missing. Returns True if the database was new.

    On SQLite, foreign keys are off while migrations run, because a migration that rebuilds a
    table (Alembic's batch mode) would otherwise delete the rows that link to it. They're checked
    before the migrations are committed.
    """
    from alembic import command

    config = _alembic_config()
    with get_engine().connect() as conn:
        raw = conn.connection.driver_connection if conn.dialect.name == "sqlite" else None
        if raw is not None:
            raw.execute("PRAGMA foreign_keys = OFF")
        try:
            with conn.begin():
                was_new = current_revision(conn) is None
                config.attributes["connection"] = conn
                command.upgrade(config, "head")
                if raw is not None and conn.exec_driver_sql("PRAGMA foreign_key_check").first():
                    raise RuntimeError("A migration left rows linking to records that don't exist")
        finally:
            if raw is not None:
                raw.execute("PRAGMA foreign_keys = ON")
    return was_new
