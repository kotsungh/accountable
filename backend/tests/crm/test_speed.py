"""With 3,000 of each record, every list, timeline, pipeline, dashboard and search request answers in under 300 ms."""

import time

import pytest
from sqlalchemy import func, select

from backend import db, seed
from backend.crm.tables import activities, contacts, deals, organizations

LIMIT_SECONDS = 0.3


@pytest.fixture(scope="module")
def large_db(tmp_path_factory, template_db):
    """The large data set, made once for this file, then copied for each test like any other database."""
    import shutil

    path = tmp_path_factory.mktemp("large") / "large.db"
    shutil.copy(template_db, path)
    mp = pytest.MonkeyPatch()
    mp.setenv("DATABASE_URL", f"sqlite:///{path.as_posix()}")
    db.dispose_engine()
    with db.get_engine().begin() as conn:
        seed.reset_data(conn, "large")
    db.dispose_engine()
    mp.undo()
    return path


@pytest.fixture
def large(large_db, database, monkeypatch, client):
    import shutil

    db.dispose_engine()
    shutil.copy(large_db, database.removeprefix("sqlite:///"))
    return client


def _busiest(column):
    """The id that appears most often in a column, for the slowest timeline."""
    with db.get_engine().connect() as conn:
        return conn.execute(
            select(column)
            .where(column.is_not(None))
            .group_by(column)
            .order_by(func.count().desc())
            .limit(1)
        ).scalar_one()


def test_the_large_set_has_3000_of_each(large):
    with db.get_engine().connect() as conn:
        for table in (organizations, contacts, deals):
            assert conn.execute(select(func.count()).select_from(table)).scalar_one() == 3_000
        logged = conn.execute(
            select(func.count())
            .select_from(activities)
            .where(activities.c.kind.in_(["note", "call", "email", "meeting"]))
        ).scalar_one()
        assert logged == 3_000


def test_every_request_answers_in_time(large):
    contact_id = _busiest(deals.c.contact_id)
    deal_id = _busiest(activities.c.deal_id)
    org_id = _busiest(deals.c.organization_id)
    paths = [
        "/api/organizations",
        "/api/contacts",
        "/api/deals",
        "/api/pipeline",
        "/api/dashboard",
        f"/api/organizations/{org_id}",
        f"/api/contacts/{contact_id}",
        f"/api/contacts/{contact_id}/timeline",
        f"/api/deals/{deal_id}",
        f"/api/deals/{deal_id}/timeline",
        f"/api/organizations/{org_id}/delete-impact",
        # Short, common text matches the most names, the slowest search.
        "/api/search?q=an",
        "/api/search?q=zzzz",
    ]
    large.get("/api/health")  # warm up
    slow = {}
    for path in paths:
        best = min(_timed(large, path) for _ in range(3))
        if best >= LIMIT_SECONDS:
            slow[path] = round(best, 3)
    assert slow == {}


def _timed(client, path: str) -> float:
    start = time.perf_counter()
    response = client.get(path)
    elapsed = time.perf_counter() - start
    assert response.status_code == 200, response.text
    return elapsed


def _timed_write(client, method: str, path: str, body: dict | None = None) -> float:
    start = time.perf_counter()
    response = client.request(method, path, json=body)
    elapsed = time.perf_counter() - start
    assert response.status_code in (200, 201), response.text
    return elapsed


def test_every_save_answers_in_time(large):
    """Moves, edits and adds, including a move into Won, the biggest column, all answer in under 300 ms."""
    with db.get_engine().connect() as conn:
        open_ids = (
            conn.execute(
                select(deals.c.id).where(deals.c.stage == "proposal").order_by(deals.c.id).limit(3)
            )
            .scalars()
            .all()
        )
        org_id = conn.execute(select(organizations.c.id).limit(1)).scalar_one()
    large.get("/api/health")  # warm up
    timings = {
        "move to won": _timed_write(
            large, "POST", f"/api/deals/{open_ids[0]}/move", {"stage": "won"}
        ),
        "move within a column": _timed_write(
            large, "POST", f"/api/deals/{open_ids[1]}/move", {"stage": "proposal", "index": 40}
        ),
        "edit a deal": _timed_write(
            large,
            "PATCH",
            f"/api/deals/{open_ids[2]}",
            {"stage": "negotiation", "notes": "Sent the contract"},
        ),
        "add a deal": _timed_write(
            large,
            "POST",
            "/api/deals",
            {"name": "Speed check", "organization_id": org_id, "value_cents": 1_000_000},
        ),
        "add a contact": _timed_write(
            large, "POST", "/api/contacts", {"name": "Speedy Check", "organization_id": org_id}
        ),
        "log an activity": _timed_write(
            large,
            "POST",
            "/api/activities",
            {"kind": "call", "description": "Checked in", "deal_id": open_ids[2]},
        ),
    }
    slow = {name: round(t, 3) for name, t in timings.items() if t >= LIMIT_SECONDS}
    assert slow == {}


def test_the_large_set_keeps_the_same_rules(large):
    """It is written in bulk for speed, so check it ends up as the move rules would leave it."""
    from backend.crm import rules

    with db.get_engine().connect() as conn:
        rows = conn.execute(
            select(
                deals.c.id,
                deals.c.stage,
                deals.c.position,
                deals.c.probability,
                deals.c.furthest_stage,
                deals.c.contact_id,
            )
        ).all()
        for stage in rules.STAGES:
            positions = sorted(r.position for r in rows if r.stage == stage)
            assert positions == list(range(len(positions))), stage
        for r in rows:
            if r.stage in rules.CLOSED_STAGES:
                assert r.probability == rules.USUAL_PROBABILITY[r.stage]
            assert r.furthest_stage != "lost"
            if r.stage in rules.OPEN_STAGES:
                assert rules.STAGES.index(r.furthest_stage) >= rules.STAGES.index(r.stage)
        won_contacts = {r.contact_id for r in rows if r.stage == "won" and r.contact_id}
        statuses = dict(
            conn.execute(
                select(contacts.c.id, contacts.c.status).where(contacts.c.id.in_(won_contacts))
            ).all()
        )
        assert set(statuses.values()) == {"customer"}
        closed = {r.id for r in rows if r.stage in rules.CLOSED_STAGES}
        moved = set(
            conn.execute(
                select(activities.c.deal_id).where(activities.c.kind == "stage_change")
            ).scalars()
        )
        assert closed <= moved
