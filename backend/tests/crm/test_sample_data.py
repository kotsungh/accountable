from collections import Counter
from datetime import datetime, timedelta

import pytest
from sqlalchemy import select

from backend import db, seed
from backend.crm import rules
from backend.crm.tables import activities, contacts, deals, organizations


def _load():
    with db.get_engine().begin() as conn:
        seed.reset_data(conn)


def _rows(table):
    with db.get_engine().connect() as conn:
        return [dict(r._mapping) for r in conn.execute(select(table).order_by(table.c.id))]


@pytest.fixture
def sample(api):
    _load()
    return api


def test_the_counts(sample):
    assert len(sample.get("/organizations")) == 15
    assert len(sample.get("/contacts")) == 45
    assert len(sample.get("/deals")) == 35
    logged = [a for a in _rows(activities) if a["kind"] in ("note", "call", "email", "meeting")]
    assert 90 <= len(logged) <= 110


def test_every_status_stage_and_type(sample):
    assert Counter(c["status"] for c in sample.get("/contacts")) == {
        "lead": 18,
        "qualified": 12,
        "customer": 15,
    }
    assert Counter(d["stage"] for d in sample.get("/deals")) == {
        "new": 5,
        "qualified": 5,
        "proposal": 5,
        "negotiation": 4,
        "won": 10,
        "lost": 6,
    }
    assert {a["kind"] for a in _rows(activities)} == {
        "note",
        "call",
        "email",
        "meeting",
        "stage_change",
        "status_change",
    }


def test_late_deals_missing_contacts_and_lost_reasons(sample):
    deal_list = sample.get("/deals")
    assert len([d for d in deal_list if d["is_late"]]) == 3
    assert len([d for d in deal_list if d["contact_id"] is None]) == 3
    lost = [d for d in deal_list if d["stage"] == "lost"]
    assert len([d for d in lost if d["lost_reason"]]) == 4
    assert all(500_000 <= d["value_cents"] <= 15_000_000 for d in deal_list)


def test_every_won_deals_contact_is_a_customer(sample):
    statuses = {c["id"]: c["status"] for c in sample.get("/contacts")}
    won = [d for d in sample.get("/deals") if d["stage"] == "won"]
    assert all(statuses[d["contact_id"]] == "customer" for d in won if d["contact_id"])


def test_follow_ups(sample, fixed_clock):
    today = fixed_clock.today()
    states = Counter(
        rules.follow_up_state(a["follow_up_date"], a["follow_up_done"], today)
        for a in _rows(activities)
    )
    assert states["upcoming"] == 6
    assert states["overdue"] == 4
    assert states["later"] == 5
    assert states["done"] == 8
    assert len(sample.get("/dashboard")["follow_ups"]) == 10


def test_history_matches_each_deals_stage(sample):
    """Every deal reached its stage through the move function, so its last move names it."""
    for deal in sample.get("/deals"):
        moves = [e for e in sample.timeline("deals", deal["id"]) if e["kind"] == "stage_change"]
        if deal["stage"] == "new":
            assert moves == []
        else:
            assert moves[0]["to_value"] == deal["stage"]
            assert (
                rules.FUNNEL_STAGES.index(deal["furthest_stage"])
                >= max(
                    rules.FUNNEL_STAGES.index(m["to_value"])
                    for m in moves
                    if m["to_value"] != "lost"
                )
                if any(m["to_value"] != "lost" for m in moves)
                else True
            )
        if deal["stage"] == "won":
            assert deal["furthest_stage"] == "won"


def test_won_deals_spread_over_the_last_12_months(sample):
    months = sample.get("/dashboard")["months"]
    assert sum(m["won_count"] for m in months) == 10
    assert len([m for m in months if m["won_count"]]) >= 7


def test_every_contact_and_deal_page_shows_an_entry(sample):
    for contact in sample.get("/contacts"):
        assert sample.timeline("contacts", contact["id"]), contact["name"]
    for deal in sample.get("/deals"):
        assert sample.timeline("deals", deal["id"]), deal["name"]


def test_websites_and_emails_use_the_example_domain(sample):
    assert all(o["website"].endswith(".example") for o in sample.get("/organizations"))
    assert all(c["email"].endswith(".example") for c in sample.get("/contacts"))


def _snapshot():
    keep = {
        organizations: ("name", "website", "industry"),
        contacts: ("name", "email", "status", "organization_id"),
        deals: (
            "name",
            "stage",
            "value_cents",
            "close_date",
            "position",
            "furthest_stage",
            "contact_id",
            "lost_reason",
        ),
        activities: (
            "kind",
            "description",
            "follow_up_date",
            "follow_up_done",
            "contact_id",
            "deal_id",
        ),
    }
    return {t.name: [tuple(r[c] for c in cols) for r in _rows(t)] for t, cols in keep.items()}


def test_the_same_data_every_time(sample):
    first = _snapshot()
    _load()
    assert _snapshot() == first


def test_dates_move_with_today(sample, fixed_clock):
    before = {d["name"]: d["close_date"] for d in sample.get("/deals")}
    fixed_clock.set(datetime(2027, 3, 3, 10, 0))
    _load()
    after = {d["name"]: d["close_date"] for d in sample.get("/deals")}
    shift = (datetime(2027, 3, 3) - datetime(2026, 6, 17)).days
    for name, close in before.items():
        assert datetime.fromisoformat(after[name]) - datetime.fromisoformat(close) == timedelta(
            days=shift
        ), name
    assert len([d for d in sample.get("/deals") if d["is_late"]]) == 3
