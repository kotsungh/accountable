"""Alembic's set-up. Uses DATABASE_URL and the shared MetaData.

New migrations get the next number as their revision id:
    uv run alembic revision --autogenerate --rev-id 0002 -m "what changed"
"""

from alembic import context

from backend import db
from backend.crm import tables

# The shared MetaData, which holds the tables of every area that is imported.
target_metadata = tables.metadata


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
