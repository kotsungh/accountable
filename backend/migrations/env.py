"""Alembic's set-up. Uses DATABASE_URL and the shared MetaData.

New migrations get the next number as their revision id:
    uv run alembic revision --autogenerate --rev-id 0002 -m "what changed"
"""

from alembic import context

from backend import db, users
from backend.crm import tables

# The modules that define tables. Importing them puts their tables on the shared MetaData.
TABLE_MODULES = (users, tables)
target_metadata = db.metadata


def run_migrations(connection) -> None:
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        render_as_batch=True,
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


connection = context.config.attributes.get("connection")
if connection is not None:
    run_migrations(connection)
else:
    with db.get_engine().begin() as conn:
        run_migrations(conn)
