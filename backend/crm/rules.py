"""The CRM's rules: stages, the move rules in docs/specs/deals.md, and the late, overdue and upcoming tests.

`move_deal` is the one way a deal changes stage or place. Dragging, the keyboard, the Move menu,
the stage bar, the edit form and the sample data all go through it.

`by` is the id of the person whose action it is, from their sign-in token. It goes into
`updated_by` on what they change and `created_by` on what they add, including the entries
Accountable writes for them. The sample data passes None: added by no one.
"""

from datetime import date, datetime, timedelta
from typing import Any, Literal

from sqlalchemy import Connection, bindparam, insert, select, update

from backend import clock
from backend.crm.tables import activities, contacts, deals

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]

STAGES: tuple[str, ...] = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES: tuple[str, ...] = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES: tuple[str, ...] = ("won", "lost")
FUNNEL_STAGES: tuple[str, ...] = ("new", "qualified", "proposal", "negotiation", "won")

USUAL_PROBABILITY = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}
STAGE_LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

STATUSES: tuple[str, ...] = ("lead", "qualified", "customer")
STATUS_LABELS = {"lead": "Lead", "qualified": "Qualified", "customer": "Customer"}

# Won and Lost columns on the pipeline show deals closed in the last 90 days.
CLOSED_COLUMN_DAYS = 90
# "The next 7 days" is today and the 7 days after it.
UPCOMING_DAYS = 7
# A new deal's close date starts 30 days from today.
NEW_DEAL_CLOSE_DAYS = 30


class NotFound(Exception):
    """The record doesn't exist."""


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date, today: date) -> bool:
    """An open deal whose close date is before today."""
    return is_open(stage) and close_date < today


def expected_revenue_cents(value_cents: int, probability: int) -> int:
    """Value times probability, in whole cents, rounded half up."""
    return (value_cents * probability + 50) // 100


def follow_up_state(follow_up_date: date | None, done: bool, today: date) -> str | None:
    """'done', 'overdue', 'upcoming' (today through today plus 7), 'later', or None with no follow-up."""
    if follow_up_date is None:
        return None
    if done:
        return "done"
    if follow_up_date < today:
        return "overdue"
    if follow_up_date <= today + timedelta(days=UPCOMING_DAYS):
        return "upcoming"
    return "later"


def closed_column_start(today: date) -> date:
    """The first close date the Won and Lost columns show: day 90 back is in, day 91 is out."""
    return today - timedelta(days=CLOSED_COLUMN_DAYS)


def shows_on_board(stage: str, close_date: date, today: date) -> bool:
    return is_open(stage) or close_date >= closed_column_start(today)


def further_stage(current: str, new: str) -> str:
    """The furthest stage reached, given a new stage. Lost never counts as further."""
    if new not in FUNNEL_STAGES:
        return current
    return new if FUNNEL_STAGES.index(new) > FUNNEL_STAGES.index(current) else current


def clean_reason(reason: str | None) -> str | None:
    if reason is None:
        return None
    reason = reason.strip()
    return reason or None


# Positions --------------------------------------------------------------------------------


def _column(conn: Connection, stage: str, exclude_id: int | None):
    return conn.execute(
        select(deals.c.id, deals.c.position, deals.c.close_date)
        .where(
            deals.c.stage == stage, *([deals.c.id != exclude_id] if exclude_id is not None else [])
        )
        .order_by(deals.c.position, deals.c.id)
    ).all()


def _renumber(conn: Connection, ordered: list[tuple[int, int | None]]) -> None:
    """Give each deal its place in the list as its position, writing only the ones that changed."""
    changes = [{"_id": deal_id, "_pos": i} for i, (deal_id, old) in enumerate(ordered) if old != i]
    if changes:
        conn.execute(
            update(deals).where(deals.c.id == bindparam("_id")).values(position=bindparam("_pos")),
            changes,
        )


def close_up(conn: Connection, stage: str, leaving_id: int | None = None) -> None:
    """Renumber a column from 0, without the deal that is leaving it, so no gaps are left."""
    rows = _column(conn, stage, leaving_id)
    _renumber(conn, [(r.id, r.position) for r in rows])


def _place(conn: Connection, deal_id: int, stage: str, index: int | None) -> None:
    """Put the deal at `index` among the cards its column shows, or at the top when index is None.

    For Won and Lost, the column shows only the last 90 days, so the index counts only those
    cards. The deal goes just before the card now at that place, or just after the last one.
    """
    today = clock.today()
    rows = _column(conn, stage, deal_id)
    ordered: list[tuple[int, int | None]] = [(r.id, r.position) for r in rows]
    visible = [r.id for r in rows if shows_on_board(stage, r.close_date, today)]
    at = 0
    if index is not None and visible:
        index = max(0, index)
        if index < len(visible):
            at = next(i for i, (rid, _) in enumerate(ordered) if rid == visible[index])
        else:
            at = next(i for i, (rid, _) in enumerate(ordered) if rid == visible[-1]) + 1
    ordered.insert(at, (deal_id, None))
    _renumber(conn, ordered)


# Timeline entries ------------------------------------------------------------------------


def _write_entry(conn: Connection, *, at: datetime, by: int | None, **values: Any) -> None:
    stamp = clock.to_utc(at)
    conn.execute(
        insert(activities).values(
            occurred_at=stamp,
            created_at=clock.utc_now(),
            updated_at=clock.utc_now(),
            created_by=by,
            follow_up_done=False,
            **values,
        )
    )


def _changed_by(by: int | None) -> dict[str, Any]:
    """The values that mark a record as just changed by this person."""
    return {"updated_at": clock.utc_now(), "updated_by": by}


def make_customer(
    conn: Connection, contact_id: int | None, at: datetime, by: int | None = None
) -> None:
    """A won deal's main contact becomes a customer, with a "Status changed" entry on them."""
    if contact_id is None:
        return
    status = conn.execute(
        select(contacts.c.status).where(contacts.c.id == contact_id)
    ).scalar_one_or_none()
    if status is None or status == "customer":
        return
    conn.execute(
        update(contacts)
        .where(contacts.c.id == contact_id)
        .values(status="customer", **_changed_by(by))
    )
    _write_entry(
        conn,
        at=at,
        by=by,
        kind="status_change",
        contact_id=contact_id,
        description=f"Status changed from {STATUS_LABELS[status]} to Customer",
        from_value=status,
        to_value="customer",
    )


# Moving, creating and editing deals -------------------------------------------------------


def move_deal(
    conn: Connection,
    deal_id: int,
    stage: str,
    index: int | None = None,
    lost_reason: str | None = None,
    at: datetime | None = None,
    by: int | None = None,
) -> None:
    """Move a deal to a stage and a place in its column, following every move rule in docs/specs/deals.md.

    Moving within the same column changes only positions and writes no entry. Either way, only
    the deal moved is marked as changed, not the cards that shift to make room.
    `at` is when the move happens, now by default. The sample data passes past times.
    """
    if stage not in STAGES:
        raise ValueError(f"Unknown stage {stage!r}")
    at = at or clock.now()
    deal = conn.execute(select(deals).where(deals.c.id == deal_id)).first()
    if deal is None:
        raise NotFound(deal_id)

    if stage == deal.stage:
        if index is not None:
            _place(conn, deal_id, stage, index)
            conn.execute(update(deals).where(deals.c.id == deal_id).values(**_changed_by(by)))
        return

    old = deal.stage
    reason = clean_reason(lost_reason) if stage == "lost" else None
    values: dict[str, Any] = {
        "stage": stage,
        "probability": USUAL_PROBABILITY[stage],
        "furthest_stage": further_stage(deal.furthest_stage, stage),
        "lost_reason": reason,
        **_changed_by(by),
    }
    if stage in CLOSED_STAGES:
        values["close_date"] = clock.local_date(at)

    close_up(conn, old, deal_id)
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    _place(conn, deal_id, stage, index)

    description = f"Moved from {STAGE_LABELS[old]} to {STAGE_LABELS[stage]}"
    if reason:
        description += f". Reason: {reason}"
    _write_entry(
        conn,
        at=at,
        by=by,
        kind="stage_change",
        deal_id=deal_id,
        description=description,
        from_value=old,
        to_value=stage,
    )

    if stage == "won":
        make_customer(conn, deal.contact_id, at, by)


def create_deal(
    conn: Connection, values: dict[str, Any], at: datetime | None = None, by: int | None = None
) -> int:
    """Add a deal at the top of its stage's column. Writes no "Moved" entry.

    A deal created at Won still makes its main contact a customer, and one created at Lost can
    have a reason. Closed deals take their stage's fixed probability.
    """
    at = at or clock.now()
    today = clock.local_date(at)
    stage = values.get("stage") or "new"
    probability = values.get("probability")
    if stage in CLOSED_STAGES or probability is None:
        probability = USUAL_PROBABILITY[stage]
    close_date = values.get("close_date") or (
        today if stage in CLOSED_STAGES else today + timedelta(days=NEW_DEAL_CLOSE_DAYS)
    )
    stamp = clock.to_utc(at)
    deal_id = conn.execute(
        insert(deals)
        .values(
            name=values["name"],
            organization_id=values["organization_id"],
            contact_id=values.get("contact_id"),
            stage=stage,
            value_cents=values.get("value_cents", 0),
            probability=probability,
            close_date=close_date,
            lost_reason=clean_reason(values.get("lost_reason")) if stage == "lost" else None,
            notes=values.get("notes"),
            position=0,
            furthest_stage=stage if stage in FUNNEL_STAGES else "new",
            created_at=stamp,
            updated_at=stamp,
            created_by=by,
        )
        .returning(deals.c.id)
    ).scalar_one()
    _place(conn, deal_id, stage, 0)
    if stage == "won":
        make_customer(conn, values.get("contact_id"), at, by)
    return deal_id


_UNSET: Any = object()


def edit_deal(
    conn: Connection, deal_id: int, changes: dict[str, Any], by: int | None = None
) -> None:
    """Edit a deal. A change of stage follows the move rules, landing at the top of the new column.

    A probability given in the same edit is kept if the deal ends up open, since the form fills
    it in from the stage and lets it be changed. Closed deals keep their fixed probability.
    """
    deal = conn.execute(select(deals).where(deals.c.id == deal_id)).first()
    if deal is None:
        raise NotFound(deal_id)
    changes = dict(changes)
    stage = changes.pop("stage", deal.stage) or deal.stage
    lost_reason = changes.pop("lost_reason", _UNSET)
    probability = changes.pop("probability", _UNSET)

    if changes:
        conn.execute(
            update(deals).where(deals.c.id == deal_id).values(**changes, **_changed_by(by))
        )

    if stage != deal.stage:
        reason = None if lost_reason is _UNSET else lost_reason
        move_deal(conn, deal_id, stage, None, reason, by=by)
    elif stage == "lost" and lost_reason is not _UNSET:
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(lost_reason=clean_reason(lost_reason), **_changed_by(by))
        )

    if probability is not _UNSET and probability is not None and is_open(stage):
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(probability=probability, **_changed_by(by))
        )
