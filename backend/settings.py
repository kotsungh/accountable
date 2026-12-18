"""Settings, read from the environment each time they're asked for, so tests can change them."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

DEFAULT_DATABASE_URL = "sqlite:///data/accountable.db"
DEFAULT_API_PORT = 8000
DEFAULT_WEB_PORT = 5173


def database_url() -> str:
    """The database to use. A relative SQLite path is taken from the repo root, not the current folder."""
    url = os.environ.get("DATABASE_URL", DEFAULT_DATABASE_URL)
    prefix = "sqlite:///"
    if url.startswith(prefix) and url != "sqlite:///:memory:":
        path = Path(url[len(prefix) :])
        if not path.is_absolute():
            path = ROOT / path
        return prefix + path.as_posix()
    return url


def sqlite_path() -> Path | None:
    """The database file, when the database is SQLite and on disk."""
    url = database_url()
    prefix = "sqlite:///"
    if url.startswith(prefix) and url != "sqlite:///:memory:":
        return Path(url[len(prefix) :])
    return None


def api_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_API_PORT", DEFAULT_API_PORT))


def web_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_WEB_PORT", DEFAULT_WEB_PORT))


def test_mode() -> bool:
    """True when ACCOUNTABLE_TEST_MODE=1, which mounts the routes the end-to-end tests use."""
    return os.environ.get("ACCOUNTABLE_TEST_MODE") == "1"
