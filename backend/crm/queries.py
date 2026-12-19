"""The CRM's queries, in SQLAlchemy Core.

Counts come from grouped queries, never one query per row. Figures by month use date ranges
worked out in Python, so no query depends on a database's own date functions.
"""

from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy import Connection, Table, and_, case, func, or_, select

from backend import clock
from backend.crm import rules
from backend.crm.tables import activities, contacts, deals, organizations
from backend.users import users

RECENT_ACTIVITY_LIMIT = 10
DASHBOARD_MONTHS = 12


def _plain(row) -> dict[str, Any]:
    """A row as a dict, with stored times as aware UTC datetimes."""
    out = dict(row._mapping)
    for key, value in out.items():
        if isinstance(value, datetime):
            out[key] = clock.from_stored(value)
    return out


class _People:
    """The names of who added a table's record and who last changed it, joined from users."""

    def __init__(self, table: Table):
        self.table = table
        self.creator = users.alias(f"{table.name}_creator")
        self.updater = users.alias(f"{table.name}_updater")

    def columns(self) -> list:
        return [
            self.creator.c.name.label("created_by_name"),
            self.updater.c.name.label("updated_by_name"),
        ]

    def join(self, from_clause):
        return from_clause.outerjoin(
            self.creator, self.table.c.created_by == self.creator.c.id
        ).outerjoin(self.updater, self.table.c.updated_by == self.updater.c.id)


# Organizations ----------------------------------------------------------------------------


def _org_counts():
    contact_counts = (
        select(contacts.c.organization_id.label("org_id"), func.count().label("n"))
        .where(contacts.c.organization_id.is_not(None))
        .group_by(contacts.c.organization_id)
        .subquery("contact_counts")
    )
    open_deals = (
        select(
            deals.c.organization_id.label("org_id"),
            func.count().label("n"),
            func.sum(deals.c.value_cents).label("value"),
        )
        .where(deals.c.stage.in_(rules.OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery("open_deals")
    )
    people = _People(organizations)
    return select(
        organizations,
        func.coalesce(contact_counts.c.n, 0).label("contact_count"),
        func.coalesce(open_deals.c.n, 0).label("open_deal_count"),
        func.coalesce(open_deals.c.value, 0).label("open_value_cents"),
        *people.columns(),
    ).select_from(
        people.join(
            organizations.outerjoin(
                contact_counts, contact_counts.c.org_id == organizations.c.id
            ).outerjoin(open_deals, open_deals.c.org_id == organizations.c.id)
        )
    )


def list_organizations(conn: Connection) -> list[dict]:
    query = _org_counts().order_by(func.lower(organizations.c.name), organizations.c.id)
    return [_plain(r) for r in conn.execute(query)]


def get_organization(conn: Connection, org_id: int) -> dict | None:
    row = conn.execute(_org_counts().where(organizations.c.id == org_id)).first()
    if row is None:
        return None
    org = _plain(row)
    org["contacts"] = list_contacts(conn, contacts.c.organization_id == org_id)
    org["deals"] = list_deals(conn, deals.c.organization_id == org_id)
    open_deals = [d for d in org["deals"] if rules.is_open(d["stage"])]
    org["expected_revenue_cents"] = sum(d["expected_revenue_cents"] for d in open_deals)
    return org


def organization_exists(conn: Connection, org_id: int) -> bool:
    return (
        conn.execute(select(organizations.c.id).where(organizations.c.id == org_id)).first()
        is not None
    )


def industries(conn: Connection) -> list[str]:
    """Industries already in use, for the form's suggestions."""
    query = (
        select(organizations.c.industry)
        .where(organizations.c.industry.is_not(None))
        .group_by(organizations.c.industry)
        .order_by(organizations.c.industry)
    )
    return [r.industry for r in conn.execute(query)]


# Contacts ---------------------------------------------------------------------------------


def list_contacts(conn: Connection, where=None) -> list[dict]:
    people = _People(contacts)
    query = select(
        contacts, organizations.c.name.label("organization_name"), *people.columns()
    ).select_from(
        people.join(
            contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
        )
    )
    if where is not None:
        query = query.where(where)
    query = query.order_by(func.lower(contacts.c.name), contacts.c.id)
    return [_plain(r) for r in conn.execute(query)]


def get_contact(conn: Connection, contact_id: int) -> dict | None:
    found = list_contacts(conn, contacts.c.id == contact_id)
    if not found:
        return None
    contact = found[0]
    contact["deals"] = list_deals(conn, deals.c.contact_id == contact_id)
    return contact


def contact_exists(conn: Connection, contact_id: int) -> bool:
    return (
        conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first() is not None
    )


# Deals ------------------------------------------------------------------------------------


def _deal_select():
    people = _People(deals)
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("contact_name"),
        *people.columns(),
    ).select_from(
        people.join(
            deals.join(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
                contacts, deals.c.contact_id == contacts.c.id
            )
        )
    )


def _deal_out(row, today: date) -> dict:
    deal = _plain(row)
    deal["expected_revenue_cents"] = rules.expected_revenue_cents(
        deal["value_cents"], deal["probability"]
    )
    deal["is_late"] = rules.is_late(deal["stage"], deal["close_date"], today)
    return deal


def list_deals(conn: Connection, where=None, order_by=None) -> list[dict]:
    today = clock.today()
    query = _deal_select()
    if where is not None:
        query = query.where(where)
    if order_by is None:
        order_by = (func.lower(deals.c.name), deals.c.id)
    query = query.order_by(*order_by)
    return [_deal_out(r, today) for r in conn.execute(query)]


def get_deal(conn: Connection, deal_id: int) -> dict | None:
    found = list_deals(conn, deals.c.id == deal_id)
    return found[0] if found else None


# Activities and timelines -----------------------------------------------------------------


def _activity_select():
    # The organization an entry belongs to: its deal's, or else its contact's.
    deal_org = organizations.alias("deal_org")
    contact_org = organizations.alias("contact_org")
    people = _People(activities)
    return select(
        activities,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
        func.coalesce(deal_org.c.name, contact_org.c.name).label("organization_name"),
        *people.columns(),
    ).select_from(
        people.join(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id)
            .outerjoin(deals, activities.c.deal_id == deals.c.id)
            .outerjoin(deal_org, deals.c.organization_id == deal_org.c.id)
            .outerjoin(contact_org, contacts.c.organization_id == contact_org.c.id)
        )
    )


def _activity_out(row, today: date) -> dict:
    entry = _plain(row)
    entry["is_system"] = entry["kind"] in ("stage_change", "status_change")
    entry["follow_up_state"] = rules.follow_up_state(
        entry["follow_up_date"], entry["follow_up_done"], today
    )
    return entry


_NEWEST_FIRST = (activities.c.occurred_at.desc(), activities.c.id.desc())


def get_activity(conn: Connection, activity_id: int) -> dict | None:
    row = conn.execute(_activity_select().where(activities.c.id == activity_id)).first()
    return _activity_out(row, clock.today()) if row else None


def deal_timeline(conn: Connection, deal_id: int) -> list[dict]:
    today = clock.today()
    query = _activity_select().where(activities.c.deal_id == deal_id).order_by(*_NEWEST_FIRST)
    return [_activity_out(r, today) for r in conn.execute(query)]


def contact_timeline(conn: Connection, contact_id: int) -> list[dict]:
    """The contact's own entries, plus those on every deal where they're the main contact now."""
    today = clock.today()
    their_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    query = (
        _activity_select()
        .where(or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(their_deals)))
        .order_by(*_NEWEST_FIRST)
    )
    return [_activity_out(r, today) for r in conn.execute(query)]


# Delete counts ----------------------------------------------------------------------------


def _count(conn: Connection, table, where) -> int:
    return conn.execute(select(func.count()).select_from(table).where(where)).scalar_one()


def organization_delete_impact(conn: Connection, org_id: int) -> dict | None:
    name = conn.execute(
        select(organizations.c.name).where(organizations.c.id == org_id)
    ).scalar_one_or_none()
    if name is None:
        return None
    org_deals = select(deals.c.id).where(deals.c.organization_id == org_id)
    return {
        "name": name,
        "deal_count": _count(conn, deals, deals.c.organization_id == org_id),
        "activity_count": _count(conn, activities, activities.c.deal_id.in_(org_deals)),
        "contact_count": _count(conn, contacts, contacts.c.organization_id == org_id),
    }


def contact_delete_impact(conn: Connection, contact_id: int) -> dict | None:
    name = conn.execute(
        select(contacts.c.name).where(contacts.c.id == contact_id)
    ).scalar_one_or_none()
    if name is None:
        return None
    return {
        "name": name,
        "activity_count": _count(conn, activities, activities.c.contact_id == contact_id),
        "deal_count": _count(conn, deals, deals.c.contact_id == contact_id),
    }


def deal_delete_impact(conn: Connection, deal_id: int) -> dict | None:
    name = conn.execute(select(deals.c.name).where(deals.c.id == deal_id)).scalar_one_or_none()
    if name is None:
        return None
    return {
        "name": name,
        "activity_count": _count(conn, activities, activities.c.deal_id == deal_id),
    }


# Pipeline ---------------------------------------------------------------------------------


def _pipeline_figures(conn: Connection, shown, today: date) -> dict[str, dict]:
    """Each column's count, value, expected revenue and late count, worked out by the database."""
    rows = conn.execute(
        select(
            deals.c.stage,
            func.count().label("count"),
            func.coalesce(func.sum(deals.c.value_cents), 0).label("value"),
            func.coalesce(func.sum(deals.c.value_cents * deals.c.probability), 0).label("weighted"),
            func.coalesce(
                func.sum(
                    case(
                        (and_(deals.c.stage.in_(rules.OPEN_STAGES), deals.c.close_date < today), 1),
                        else_=0,
                    )
                ),
                0,
            ).label("late"),
        )
        .where(shown)
        .group_by(deals.c.stage)
    ).all()
    found = {r.stage: r for r in rows}
    figures = {}
    for stage in rules.STAGES:
        r = found.get(stage)
        figures[stage] = {
            "count": r.count if r else 0,
            "value_cents": int(r.value) if r else 0,
            # Values are whole dollars, so value times probability is whole cents: no rounding is lost.
            "expected_revenue_cents": (int(r.weighted) + 50) // 100 if r else 0,
            "late": int(r.late) if r else 0,
        }
    return figures


def pipeline(conn: Connection) -> dict:
    """The board: every open deal, and won and lost deals closed in the last 90 days, in position order."""
    today = clock.today()
    shown = or_(
        deals.c.stage.in_(rules.OPEN_STAGES),
        and_(
            deals.c.stage.in_(rules.CLOSED_STAGES),
            deals.c.close_date >= rules.closed_column_start(today),
        ),
    )
    cards = list_deals(conn, shown, order_by=(deals.c.position, deals.c.id))
    figures = _pipeline_figures(conn, shown, today)
    columns = []
    for stage in rules.STAGES:
        f = figures[stage]
        columns.append(
            {
                "stage": stage,
                "deals": [d for d in cards if d["stage"] == stage],
                "count": f["count"],
                "value_cents": f["value_cents"],
                "expected_revenue_cents": f["expected_revenue_cents"],
            }
        )
    open_figures = [figures[stage] for stage in rules.OPEN_STAGES]
    return {
        "columns": columns,
        "totals": {
            "open_count": sum(f["count"] for f in open_figures),
            "open_value_cents": sum(f["value_cents"] for f in open_figures),
            "expected_revenue_cents": sum(f["expected_revenue_cents"] for f in open_figures),
            "late_count": sum(f["late"] for f in open_figures),
        },
        "closed_since": rules.closed_column_start(today),
    }


# Dashboard --------------------------------------------------------------------------------


def _month_start(day: date) -> date:
    return day.replace(day=1)


def _add_months(day: date, months: int) -> date:
    index = day.year * 12 + day.month - 1 + months
    return date(index // 12, index % 12 + 1, 1)


def dashboard_months(today: date) -> list[tuple[date, date]]:
    """The last 12 months including this one, as [start, end) date ranges, oldest first."""
    this_month = _month_start(today)
    return [
        (_add_months(this_month, i), _add_months(this_month, i + 1))
        for i in range(-(DASHBOARD_MONTHS - 1), 1)
    ]


def dashboard(conn: Connection) -> dict:
    today = clock.today()
    months = dashboard_months(today)
    window_start, window_end = months[0][0], months[-1][1]

    # Open deals: total, expected revenue, late count, and the split by stage.
    by_stage_rows = conn.execute(
        select(
            deals.c.stage,
            func.count().label("count"),
            func.coalesce(func.sum(deals.c.value_cents), 0).label("value"),
            func.coalesce(func.sum(deals.c.value_cents * deals.c.probability), 0).label("weighted"),
            func.coalesce(func.sum(case((deals.c.close_date < today, 1), else_=0)), 0).label(
                "late"
            ),
        )
        .where(deals.c.stage.in_(rules.OPEN_STAGES))
        .group_by(deals.c.stage)
    ).all()
    found = {r.stage: r for r in by_stage_rows}
    by_stage = []
    for stage in rules.OPEN_STAGES:
        r = found.get(stage)
        by_stage.append(
            {
                "stage": stage,
                "count": r.count if r else 0,
                "value_cents": int(r.value) if r else 0,
                "expected_revenue_cents": (int(r.weighted) + 50) // 100 if r else 0,
            }
        )
    open_figures = {
        "count": sum(s["count"] for s in by_stage),
        "value_cents": sum(s["value_cents"] for s in by_stage),
        "expected_revenue_cents": (sum(int(r.weighted) for r in by_stage_rows) + 50) // 100,
        "late_count": sum(int(r.late) for r in by_stage_rows),
    }

    # Won and lost by month, from date ranges worked out here.
    bucket = case(
        *[
            (and_(deals.c.close_date >= start, deals.c.close_date < end), i)
            for i, (start, end) in enumerate(months)
        ],
        else_=None,
    ).label("bucket")
    month_rows = conn.execute(
        select(
            bucket,
            deals.c.stage,
            func.count().label("count"),
            func.sum(deals.c.value_cents).label("value"),
        )
        .where(
            deals.c.stage.in_(rules.CLOSED_STAGES),
            deals.c.close_date >= window_start,
            deals.c.close_date < window_end,
        )
        .group_by(bucket, deals.c.stage)
    ).all()
    by_month = [
        {"month": start, "won_count": 0, "won_value_cents": 0, "lost_count": 0}
        for start, _ in months
    ]
    for r in month_rows:
        entry = by_month[r.bucket]
        if r.stage == "won":
            entry["won_count"] = r.count
            entry["won_value_cents"] = int(r.value)
        else:
            entry["lost_count"] = r.count
    won_total = sum(r.count for r in month_rows if r.stage == "won")
    closed_total = sum(r.count for r in month_rows)

    # The funnel: deals created in the window, counted at every stage up to the furthest they reached.
    funnel_rows = conn.execute(
        select(
            deals.c.furthest_stage,
            func.count().label("count"),
            func.sum(deals.c.value_cents).label("value"),
        )
        .where(deals.c.created_at >= clock.local_midnight_utc(window_start))
        .group_by(deals.c.furthest_stage)
    ).all()
    reached = {r.furthest_stage: (r.count, int(r.value)) for r in funnel_rows}
    funnel = []
    for i, stage in enumerate(rules.FUNNEL_STAGES):
        later = rules.FUNNEL_STAGES[i:]
        funnel.append(
            {
                "stage": stage,
                "count": sum(reached.get(s, (0, 0))[0] for s in later),
                "value_cents": sum(reached.get(s, (0, 0))[1] for s in later),
            }
        )

    # Follow-ups due: overdue and the next 7 days, oldest first. Done ones never show.
    follow_up_rows = conn.execute(
        _activity_select()
        .where(
            activities.c.follow_up_date.is_not(None),
            activities.c.follow_up_done.is_(False),
            activities.c.follow_up_date <= today + timedelta(days=rules.UPCOMING_DAYS),
        )
        .order_by(activities.c.follow_up_date, activities.c.occurred_at, activities.c.id)
    ).all()

    # The latest entries that have already happened.
    recent_rows = conn.execute(
        _activity_select()
        .where(activities.c.occurred_at <= clock.utc_now())
        .order_by(*_NEWEST_FIRST)
        .limit(RECENT_ACTIVITY_LIMIT)
    ).all()

    this_month = by_month[-1]
    return {
        "today": today,
        "open": open_figures,
        "won_this_month": {
            "count": this_month["won_count"],
            "value_cents": this_month["won_value_cents"],
        },
        "win_rate": {
            "won": won_total,
            "closed": closed_total,
            # Rounded half up, as expected revenue is: 1 won of 8 closed is 13%, not 12%.
            "percent": (200 * won_total + closed_total) // (2 * closed_total)
            if closed_total
            else None,
        },
        "months": by_month,
        "by_stage": by_stage,
        "funnel": funnel,
        "follow_ups": [_activity_out(r, today) for r in follow_up_rows],
        "recent": [_activity_out(r, today) for r in recent_rows],
    }
