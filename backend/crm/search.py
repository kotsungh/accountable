"""Search by part of a name, across organizations, contacts and deals.

Both sides are lowered before comparing, so case is ignored for every letter on both databases:
`db.py` gives SQLite a `lower` that works like Postgres's. `%` and `_` are escaped, so they match
only themselves.
"""

from collections.abc import Callable

from pydantic import BaseModel
from sqlalchemy import Connection, Select, Table, case, func, select

from backend.crm.schemas import StageName
from backend.crm.tables import contacts, deals, organizations

MATCHES_PER_KIND = 5
SHORTEST_TEXT = 2


class OrganizationMatch(BaseModel):
    id: int
    name: str
    industry: str | None


class ContactMatch(BaseModel):
    id: int
    name: str
    job_title: str | None
    organization_name: str | None


class DealMatch(BaseModel):
    id: int
    name: str
    organization_name: str
    stage: StageName


class OrganizationGroup(BaseModel):
    total: int
    matches: list[OrganizationMatch]


class ContactGroup(BaseModel):
    total: int
    matches: list[ContactMatch]


class DealGroup(BaseModel):
    total: int
    matches: list[DealMatch]


class SearchResults(BaseModel):
    organizations: OrganizationGroup
    contacts: ContactGroup
    deals: DealGroup


def _organization_query():
    return select(organizations.c.id, organizations.c.name, organizations.c.industry)


def _contact_query():
    return select(
        contacts.c.id,
        contacts.c.name,
        contacts.c.job_title,
        organizations.c.name.label("organization_name"),
    ).select_from(
        contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    )


def _deal_query():
    return select(
        deals.c.id,
        deals.c.name,
        deals.c.stage,
        organizations.c.name.label("organization_name"),
    ).select_from(deals.join(organizations, deals.c.organization_id == organizations.c.id))


_KINDS: dict[str, tuple[Table, Callable[[], Select]]] = {
    "organizations": (organizations, _organization_query),
    "contacts": (contacts, _contact_query),
    "deals": (deals, _deal_query),
}


def _group(conn: Connection, table: Table, query: Callable[[], Select], text: str) -> dict:
    """How many of one kind match in all, and the first few: names that start with the text first."""
    name = func.lower(table.c.name)
    matching = name.contains(text, autoescape=True)
    total = conn.execute(select(func.count()).select_from(table).where(matching)).scalar_one()
    starts_first = case((name.startswith(text, autoescape=True), 0), else_=1)
    rows = conn.execute(
        query().where(matching).order_by(starts_first, name, table.c.id).limit(MATCHES_PER_KIND)
    )
    return {"total": total, "matches": [dict(r._mapping) for r in rows]}


def search(conn: Connection, q: str) -> dict:
    text = q.strip().lower()
    if len(text) < SHORTEST_TEXT:
        return {kind: {"total": 0, "matches": []} for kind in _KINDS}
    return {kind: _group(conn, table, query, text) for kind, (table, query) in _KINDS.items()}
