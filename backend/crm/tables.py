"""The CRM's four tables, on the shared MetaData. Migrations 0001 and 0003 make the same tables.

Change a table only through a new numbered migration, and change this file to match.
`backend/tests/test_migrations.py` fails if the two drift apart.
"""

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Table,
    Text,
    false,
)

from backend.db import metadata
from backend.users import users

NAME_LENGTH = 200


def _timestamps() -> list[Column]:
    return [
        Column("created_at", DateTime(timezone=True), nullable=False),
        Column("updated_at", DateTime(timezone=True), nullable=False),
    ]


def _who() -> list[Column]:
    """Who added the record and who last changed it. Empty for the sample data."""
    return [
        Column("created_by", Integer, ForeignKey(users.c.id, ondelete="SET NULL")),
        Column("updated_by", Integer, ForeignKey(users.c.id, ondelete="SET NULL")),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(NAME_LENGTH), nullable=False),
    Column("website", Text),
    Column("industry", Text),
    Column("notes", Text),
    *_timestamps(),
    *_who(),
    CheckConstraint("name <> ''", name="name_not_blank"),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(NAME_LENGTH), nullable=False),
    Column("email", Text),
    Column("phone", Text),
    Column("job_title", Text),
    Column("notes", Text),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", String(20), nullable=False, server_default="lead"),
    *_timestamps(),
    *_who(),
    CheckConstraint("name <> ''", name="name_not_blank"),
    CheckConstraint("status IN ('lead', 'qualified', 'customer')", name="status_valid"),
    Index("ix_contacts_organization_id", "organization_id"),
    Index("ix_contacts_status", "status"),
)

_STAGE_LIST = "'new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'"
_FUNNEL_LIST = "'new', 'qualified', 'proposal', 'negotiation', 'won'"

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(NAME_LENGTH), nullable=False),
    Column(
        "organization_id",
        Integer,
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
    ),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("stage", String(20), nullable=False),
    Column("value_cents", BigInteger, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("lost_reason", Text),
    Column("notes", Text),
    Column("position", Integer, nullable=False, server_default="0"),
    Column("furthest_stage", String(20), nullable=False),
    *_timestamps(),
    *_who(),
    CheckConstraint("name <> ''", name="name_not_blank"),
    CheckConstraint(f"stage IN ({_STAGE_LIST})", name="stage_valid"),
    CheckConstraint(f"furthest_stage IN ({_FUNNEL_LIST})", name="furthest_stage_valid"),
    CheckConstraint("value_cents >= 0", name="value_not_negative"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="probability_range"),
    CheckConstraint("lost_reason IS NULL OR stage = 'lost'", name="lost_reason_only_when_lost"),
    Index("ix_deals_organization_id", "organization_id"),
    Index("ix_deals_contact_id", "contact_id"),
    Index("ix_deals_stage_position", "stage", "position"),
)

LOGGED_KINDS = ("note", "call", "email", "meeting")
SYSTEM_KINDS = ("stage_change", "status_change")

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("kind", String(20), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE")),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime(timezone=True), nullable=False),
    Column("follow_up_date", Date),
    Column("follow_up_done", Boolean, nullable=False, server_default=false()),
    Column("from_value", String(20)),
    Column("to_value", String(20)),
    *_timestamps(),
    *_who(),
    CheckConstraint(
        "kind IN ('note', 'call', 'email', 'meeting', 'stage_change', 'status_change')",
        name="kind_valid",
    ),
    CheckConstraint(
        "(contact_id IS NOT NULL AND deal_id IS NULL) OR (contact_id IS NULL AND deal_id IS NOT NULL)",
        name="one_record",
    ),
    Index("ix_activities_contact_id_occurred_at", "contact_id", "occurred_at"),
    Index("ix_activities_deal_id_occurred_at", "deal_id", "occurred_at"),
    Index("ix_activities_follow_up_date", "follow_up_date"),
)
