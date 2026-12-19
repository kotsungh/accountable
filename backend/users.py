"""The people who use Accountable, so records can name who added and changed them.

Each request's token brings the table up to date: a person appears the first time they use
Accountable, and their email and name follow any change made in Supabase. Migration 0002 makes
the table.
"""

import re
from dataclasses import dataclass
from typing import Any

from sqlalchemy import Column, Connection, DateTime, Integer, String, Table, Text, select
from sqlalchemy.dialects import postgresql, sqlite

from backend import clock
from backend.db import metadata

users = Table(
    "users",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("auth_id", String(64), nullable=False, unique=True),
    Column("email", Text, nullable=False),
    Column("name", Text, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("updated_at", DateTime(timezone=True), nullable=False),
)


@dataclass(frozen=True)
class Person:
    """The signed-in person."""

    id: int
    name: str
    email: str
    initials: str


_WORD_BREAKS = re.compile(r"[\s._\-]+")


def name_from(email: str, display_name: Any = None) -> str:
    """The display name set in Supabase, or else the part of the email before the @."""
    if isinstance(display_name, str) and display_name.strip():
        return display_name.strip()
    return email.split("@", 1)[0]


def initials_of(name: str) -> str:
    """The first letters of the first and last words, in capitals. One word gives one letter."""
    words = [word for word in _WORD_BREAKS.split(name) if word]
    if not words:
        return "?"
    if len(words) == 1:
        return words[0][0].upper()
    return (words[0][0] + words[-1][0]).upper()


def _upsert(conn: Connection):
    """An insert that updates the row already there for the same auth_id."""
    dialect = postgresql if conn.dialect.name == "postgresql" else sqlite
    return dialect.insert(users)


def remember(conn: Connection, auth_id: str, email: str, name: str) -> Person:
    """The person with this Supabase user id, added or brought up to date only when needed."""
    row = conn.execute(select(users).where(users.c.auth_id == auth_id)).first()
    if row is None or (row.email, row.name) != (email, name):
        now = clock.utc_now()
        insert = _upsert(conn).values(
            auth_id=auth_id, email=email, name=name, created_at=now, updated_at=now
        )
        # Two first requests at once both insert: the second updates the first's row instead.
        insert = insert.on_conflict_do_update(
            index_elements=[users.c.auth_id],
            set_={"email": email, "name": name, "updated_at": now},
        )
        conn.execute(insert)
        row = conn.execute(select(users).where(users.c.auth_id == auth_id)).one()
    return Person(id=row.id, name=row.name, email=row.email, initials=initials_of(row.name))
