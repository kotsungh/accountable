"""Who added and who last changed each organization, contact, deal and activity.

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-19 10:30:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLES = ("organizations", "contacts", "deals", "activities")
COLUMNS = ("created_by", "updated_by")


def upgrade() -> None:
    for table in TABLES:
        with op.batch_alter_table(table, schema=None) as batch_op:
            for column in COLUMNS:
                batch_op.add_column(sa.Column(column, sa.Integer(), nullable=True))
                batch_op.create_foreign_key(
                    batch_op.f(f"fk_{table}_{column}_users"),
                    "users",
                    [column],
                    ["id"],
                    ondelete="SET NULL",
                )


def downgrade() -> None:
    for table in TABLES:
        with op.batch_alter_table(table, schema=None) as batch_op:
            for column in COLUMNS:
                batch_op.drop_constraint(
                    batch_op.f(f"fk_{table}_{column}_users"), type_="foreignkey"
                )
                batch_op.drop_column(column)
