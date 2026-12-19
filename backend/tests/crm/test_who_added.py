"""Who added and who last changed each record and activity, from the token and never the request."""

from datetime import datetime

import pytest
from alembic import command
from sqlalchemy import insert

from backend import db, seed
from backend.crm import queries
from backend.crm.tables import organizations

ROBIN = "Robin Unit"
SAM = "Sam Okafor"


def _who(record: dict) -> tuple[str | None, str | None]:
    return record["created_by_name"], record["updated_by_name"]


@pytest.fixture
def sam(api):
    return api.as_person(SAM)


def test_a_new_record_names_who_added_it_and_no_one_has_changed_it(api):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"], contact_id=contact["id"])
    activity = api.activity(contact_id=contact["id"])
    for record in (org, contact, deal, activity):
        assert _who(record) == (ROBIN, None)
    assert _who(api.get("/organizations")[0]) == (ROBIN, None)
    assert _who(api.get("/contacts")[0]) == (ROBIN, None)
    assert _who(api.get("/deals")[0]) == (ROBIN, None)


def test_an_edit_names_who_last_changed_it(api, sam, fixed_clock):
    org = api.org()
    contact = api.contact()
    deal = api.deal(org["id"])
    activity = api.activity(contact_id=contact["id"])
    fixed_clock.set(datetime(2026, 6, 17, 12, 0))
    edits = [
        (f"/organizations/{org['id']}", {"industry": "Logistics"}),
        (f"/contacts/{contact['id']}", {"job_title": "Buyer"}),
        (f"/deals/{deal['id']}", {"value_cents": 900_000}),
        (f"/activities/{activity['id']}", {"description": "Called twice"}),
    ]
    for path, body in edits:
        changed = sam.ok(sam.client.patch(f"/api{path}", json=body))
        assert _who(changed) == (ROBIN, SAM)
        assert changed["updated_at"] > changed["created_at"]


def test_who_comes_from_the_token_never_the_request(api, sam):
    sneaky = {"created_by": 999, "updated_by": 999, "created_by_name": "Someone else"}
    org = api.org(**sneaky)
    assert _who(org) == (ROBIN, None)
    body = {**sneaky, "industry": "Logistics"}
    changed = sam.ok(sam.client.patch(f"/api/organizations/{org['id']}", json=body))
    assert _who(changed) == (ROBIN, SAM)


def test_moving_a_deal_changes_only_that_deal(api, sam):
    org = api.org()
    first = api.deal(org["id"], name="First")
    second = api.deal(org["id"], name="Second")
    third = api.deal(org["id"], name="Third")

    sam.move(first["id"], "new", index=0)
    assert _who(api.deal_now(first["id"])) == (ROBIN, SAM)
    assert _who(api.deal_now(second["id"])) == (ROBIN, None)

    sam.move(third["id"], "qualified")
    assert _who(api.deal_now(third["id"])) == (ROBIN, SAM)
    assert _who(api.deal_now(second["id"])) == (ROBIN, None)
    entry = api.timeline("deals", third["id"])[0]
    assert entry["kind"] == "stage_change"
    assert _who(entry) == (SAM, None)


def test_a_move_to_won_names_the_mover_on_the_contact_it_makes_a_customer(api, sam):
    org = api.org()
    contact = api.contact(organization_id=org["id"], status="qualified")
    deal = api.deal(org["id"], contact_id=contact["id"])
    sam.move(deal["id"], "won")
    assert _who(api.get(f"/contacts/{contact['id']}")) == (ROBIN, SAM)
    status_entry = next(
        e for e in api.timeline("contacts", contact["id"]) if e["kind"] == "status_change"
    )
    assert _who(status_entry) == (SAM, None)


def test_a_deal_added_at_won_names_who_added_it_on_the_customer(api, sam):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    sam.deal(org["id"], contact_id=contact["id"], stage="won")
    assert _who(api.get(f"/contacts/{contact['id']}")) == (ROBIN, SAM)


def test_a_stage_change_in_an_edit_names_the_editor(api, sam):
    org = api.org()
    deal = api.deal(org["id"])
    sam.ok(sam.client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}))
    assert _who(api.deal_now(deal["id"])) == (ROBIN, SAM)
    assert _who(api.timeline("deals", deal["id"])[0]) == (SAM, None)


def test_marking_a_follow_up_done_names_who_did_it(api, sam):
    contact = api.contact()
    activity = api.activity(contact_id=contact["id"], follow_up_date="2026-06-20")
    done = sam.ok(
        sam.client.patch(f"/api/activities/{activity['id']}", json={"follow_up_done": True})
    )
    assert _who(done) == (ROBIN, SAM)


def test_the_dashboard_names_who_added_each_entry(api):
    contact = api.contact()
    api.activity(contact_id=contact["id"], follow_up_date="2026-06-18")
    dashboard = api.get("/dashboard")
    assert _who(dashboard["recent"][0]) == (ROBIN, None)
    assert _who(dashboard["follow_ups"][0]) == (ROBIN, None)


def test_the_sample_data_was_added_by_no_one(api, conn):
    seed.load_sample_data(conn)
    conn.commit()
    for path in ("/organizations", "/contacts", "/deals"):
        assert {_who(record) for record in api.get(path)} == {(None, None)}
    assert {_who(entry) for entry in api.get("/dashboard")["recent"]} == {(None, None)}


def test_records_from_before_the_change_keep_their_data_and_name_no_one(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{(tmp_path / 'old.db').as_posix()}")
    db.dispose_engine()
    config = db._alembic_config()
    with db.get_engine().begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "0001")
        now = datetime(2026, 1, 5, 9, 0)
        conn.execute(insert(organizations).values(name="Old Co", created_at=now, updated_at=now))
    db.upgrade()
    with db.get_engine().connect() as conn:
        [org] = queries.list_organizations(conn)
    assert org["name"] == "Old Co"
    assert _who(org) == (None, None)
    db.dispose_engine()
