"""The dashboard's figures on a small hand-built data set, against hand-worked answers.

Today is Wednesday, June 17, 2026, so the 12 months run from July 2025 to June 2026.
"""

from datetime import datetime, timedelta

import pytest

from backend.tests.conftest import FIXED_NOW

DOLLARS = 100  # cents in a dollar


@pytest.fixture
def board(api, fixed_clock):
    org = api.org()

    def deal_at(when: datetime, name: str, dollars: int, **values) -> dict:
        fixed_clock.set(when)
        return api.deal(org["id"], name=name, value_cents=dollars * DOLLARS, **values)

    def move_at(when: datetime, deal: dict, stage: str) -> None:
        fixed_clock.set(when)
        api.move(deal["id"], stage)

    # Before the 12 months: left out of the charts, the win rate and the funnel.
    ancient = deal_at(datetime(2025, 6, 20, 9), "Ancient", 99_000)
    move_at(datetime(2025, 6, 20, 9), ancient, "won")

    a = deal_at(datetime(2025, 8, 10, 9), "A", 10_000)
    move_at(datetime(2025, 8, 10, 15), a, "won")  # won in August 2025

    b = deal_at(datetime(2026, 1, 5, 9), "B", 20_000)
    move_at(datetime(2026, 1, 10, 9), b, "proposal")
    move_at(datetime(2026, 1, 15, 9), b, "lost")  # lost in January, after reaching Proposal

    g = deal_at(datetime(2026, 3, 3, 9), "G", 15_000, stage="qualified")
    move_at(datetime(2026, 3, 5, 9), g, "lost")  # lost in March, after reaching Qualified

    h = deal_at(datetime(2026, 5, 31, 9), "H", 5_000)
    move_at(datetime(2026, 5, 31, 23), h, "won")  # the last day of May

    c = deal_at(datetime(2026, 6, 1, 0, 30), "C", 30_000, stage="negotiation")
    move_at(datetime(2026, 6, 1, 8), c, "won")  # the first day of June: this month

    fixed_clock.set(FIXED_NOW)
    yesterday = (FIXED_NOW.date() - timedelta(days=1)).isoformat()
    api.deal(org["id"], name="D", value_cents=40_000 * DOLLARS, close_date=yesterday)  # late
    api.deal(org["id"], name="E", value_cents=50_000 * DOLLARS, stage="proposal")
    api.deal(org["id"], name="F", value_cents=60_000 * DOLLARS, stage="negotiation")
    return org


def test_open_value_expected_revenue_and_late_count(api, board):
    figures = api.get("/dashboard")
    assert figures["today"] == "2026-06-17"
    assert figures["open"] == {
        "count": 3,
        "value_cents": 150_000 * DOLLARS,
        "expected_revenue_cents": (4_000 + 25_000 + 45_000) * DOLLARS,
        "late_count": 1,
    }


def test_won_this_month_counts_from_the_first_of_the_month(api, board):
    assert api.get("/dashboard")["won_this_month"] == {"count": 1, "value_cents": 30_000 * DOLLARS}


def test_win_rate_over_the_last_12_months(api, board):
    assert api.get("/dashboard")["win_rate"] == {"won": 3, "closed": 5, "percent": 60}


def test_the_win_rate_rounds_halves_up(api, client):
    org = api.org()
    deals = [api.deal(org["id"], name=f"Deal {i}") for i in range(8)]
    api.move(deals[0]["id"], "won")
    for deal in deals[1:]:
        api.move(deal["id"], "lost")
    # 1 of 8 is 12.5%, shown as 13%, as expected revenue rounds halves up.
    assert api.get("/dashboard")["win_rate"] == {"won": 1, "closed": 8, "percent": 13}


def test_revenue_and_won_and_lost_counts_for_each_of_12_months(api, board):
    months = api.get("/dashboard")["months"]
    assert [m["month"] for m in months] == [
        "2025-07-01",
        "2025-08-01",
        "2025-09-01",
        "2025-10-01",
        "2025-11-01",
        "2025-12-01",
        "2026-01-01",
        "2026-02-01",
        "2026-03-01",
        "2026-04-01",
        "2026-05-01",
        "2026-06-01",
    ]
    by_month = {
        m["month"]: (m["won_count"], m["won_value_cents"] // DOLLARS, m["lost_count"])
        for m in months
    }
    assert by_month["2025-08-01"] == (1, 10_000, 0)
    assert by_month["2026-01-01"] == (0, 0, 1)
    assert by_month["2026-03-01"] == (0, 0, 1)
    assert by_month["2026-05-01"] == (1, 5_000, 0)
    assert by_month["2026-06-01"] == (1, 30_000, 0)
    assert sum(m["won_count"] for m in months) == 3
    assert sum(m["lost_count"] for m in months) == 2


def test_open_pipeline_by_stage(api, board):
    by_stage = {
        s["stage"]: (
            s["count"],
            s["value_cents"] // DOLLARS,
            s["expected_revenue_cents"] // DOLLARS,
        )
        for s in api.get("/dashboard")["by_stage"]
    }
    assert by_stage == {
        "new": (1, 40_000, 4_000),
        "qualified": (0, 0, 0),
        "proposal": (1, 50_000, 25_000),
        "negotiation": (1, 60_000, 45_000),
    }


def test_the_funnel_counts_each_deal_at_every_stage_it_reached(api, board):
    funnel = [
        (s["stage"], s["count"], s["value_cents"] // DOLLARS)
        for s in api.get("/dashboard")["funnel"]
    ]
    assert funnel == [
        ("new", 8, 230_000),
        ("qualified", 7, 190_000),
        ("proposal", 6, 175_000),
        ("negotiation", 4, 105_000),
        ("won", 3, 45_000),
    ]


def test_with_no_deals_the_figures_are_zero(api):
    figures = api.get("/dashboard")
    assert figures["open"] == {
        "count": 0,
        "value_cents": 0,
        "expected_revenue_cents": 0,
        "late_count": 0,
    }
    assert figures["win_rate"] == {"won": 0, "closed": 0, "percent": None}
    assert len(figures["months"]) == 12 and all(m["won_count"] == 0 for m in figures["months"])
    assert [s["count"] for s in figures["funnel"]] == [0, 0, 0, 0, 0]
    assert figures["follow_ups"] == [] and figures["recent"] == []


def test_follow_ups_due(api, client, fixed_clock):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"])
    today = fixed_clock.today()

    def follow_up(description: str, days: int, **record) -> dict:
        return api.activity(
            description, follow_up_date=(today + timedelta(days=days)).isoformat(), **record
        )

    follow_up("Week later", 7, deal_id=deal["id"])
    follow_up("Eight days", 8, contact_id=contact["id"])
    follow_up("Today", 0, contact_id=contact["id"])
    follow_up("Overdue", -7, deal_id=deal["id"])
    done = follow_up("Done", -1, contact_id=contact["id"])
    api.ok(client.patch(f"/api/activities/{done['id']}", json={"follow_up_done": True}))
    api.activity("No follow-up", contact_id=contact["id"])

    due = api.get("/dashboard")["follow_ups"]
    assert [(f["description"], f["follow_up_state"]) for f in due] == [
        ("Overdue", "overdue"),
        ("Today", "upcoming"),
        ("Week later", "upcoming"),
    ]
    assert due[0]["deal_name"] == "Support renewal"
    assert due[1]["contact_name"] == "Maria Lopez"


def test_the_10_latest_entries_with_future_ones_left_out(api, fixed_clock):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"])
    now = fixed_clock.now()
    for i in range(12):
        api.activity(
            f"Entry {i}",
            contact_id=contact["id"],
            occurred_at=(now - timedelta(hours=12 - i)).isoformat(),
        )
    api.activity(
        "Tomorrow's meeting",
        kind="meeting",
        contact_id=contact["id"],
        occurred_at=(now + timedelta(days=1)).isoformat(),
    )
    api.move(deal["id"], "proposal")  # written now, so it's the newest

    recent = api.get("/dashboard")["recent"]
    assert [r["description"] for r in recent] == ["Moved from New to Proposal"] + [
        f"Entry {i}" for i in range(11, 2, -1)
    ]
    assert recent[0]["is_system"] is True and recent[0]["to_value"] == "proposal"
    assert recent[0]["deal_name"] == "Support renewal"
