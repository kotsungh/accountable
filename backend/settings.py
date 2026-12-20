"""Settings, read from the environment each time they're asked for, so tests can change them."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

DEFAULT_DATABASE_URL = "sqlite:///data/accountable.db"
DEFAULT_API_PORT = 8000
DEFAULT_WEB_PORT = 5173
DEFAULT_FRONTEND_DIST = ROOT / "frontend" / "dist"
# OpenRouter's router across its free models.
DEFAULT_OPENROUTER_MODEL = "openrouter/free"

# Supabase gives a postgresql:// address. SQLAlchemy reads that as psycopg2, so it's told psycopg.
_POSTGRES_PREFIXES = ("postgresql://", "postgres://")
_PSYCOPG_PREFIX = "postgresql+psycopg://"


def database_url() -> str:
    """The database to use. A relative SQLite path is taken from the repo root, not the current folder."""
    url = os.environ.get("DATABASE_URL") or DEFAULT_DATABASE_URL
    for prefix in _POSTGRES_PREFIXES:
        if url.startswith(prefix):
            return _PSYCOPG_PREFIX + url[len(prefix) :]
    prefix = "sqlite:///"
    if url.startswith(prefix) and url != "sqlite:///:memory:":
        path = Path(url[len(prefix) :])
        if not path.is_absolute():
            path = ROOT / path
        return prefix + path.as_posix()
    return url


def is_postgres() -> bool:
    return database_url().startswith("postgresql")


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


def port() -> int:
    """The port `npm start` listens on: Render's PORT, or the API port on this computer."""
    return int(os.environ.get("PORT") or api_port())


def test_mode() -> bool:
    """True when ACCOUNTABLE_TEST_MODE=1, which mounts the routes the end-to-end tests use."""
    return os.environ.get("ACCOUNTABLE_TEST_MODE") == "1"


def test_sign_in() -> bool:
    """True when ACCOUNTABLE_TEST_SIGN_IN=1: the backend stands in for Supabase Auth."""
    return os.environ.get("ACCOUNTABLE_TEST_SIGN_IN") == "1"


def supabase_url() -> str:
    """The Supabase project's address, without a trailing slash, or "" when it isn't set."""
    return os.environ.get("SUPABASE_URL", "").strip().rstrip("/")


def supabase_publishable_key() -> str:
    return os.environ.get("SUPABASE_PUBLISHABLE_KEY", "").strip()


def openrouter_api_key() -> str:
    """The OpenRouter key for the Copilot's model, or "" when it isn't set."""
    return os.environ.get("OPENROUTER_API_KEY", "").strip()


def openrouter_model() -> str:
    """The Copilot's model, by its OpenRouter name."""
    return os.environ.get("OPENROUTER_MODEL", "").strip() or DEFAULT_OPENROUTER_MODEL


def frontend_dist() -> Path:
    """Where `npm run build` puts the frontend, which the backend serves."""
    return Path(os.environ.get("ACCOUNTABLE_FRONTEND_DIST") or DEFAULT_FRONTEND_DIST)
