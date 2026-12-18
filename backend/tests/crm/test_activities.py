from datetime import UTC, datetime, timedelta

import pytest


@pytest.fixture
def records(api):
    org = api.org()
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"], contact_id=contact["id"])
    return {"contact": contact, "deal": deal}


@pytest.mark.parametrize("kind", ["note", "call", "email", "meeting"])
def test_each_type_can_be_logged_on_a_contact_or_a_deal(api, records, kind):
    on_contact = api.activity(f"A {kind}", kind=kind, contact_id=records["contact"]["id"])
    on_deal = api.activity(f"A {kind}", kind=kind, deal_id=records["deal"]["id"])
    assert (on_contact["kind"], on_contact["contact_id"], on_contact["deal_id"]) == (
        kind,
        records["contact"]["id"],
        None,
    )
    assert (on_deal["kind"], on_deal["deal_id"], on_deal["contact_id"]) == (
        kind,
        records["deal"]["id"],
        None,
    )
    assert on_contact["contact_name"] == "Maria Lopez"
    assert on_deal["deal_name"] == "Support renewal"
    assert on_contact["is_system"] is False and on_contact["follow_up_done"] is False


def test_each_entry_names_its_organization(api):
    """The deal's organization, or else the contact's: the follow-ups list shows it."""
    harbour = api.org()
    pinecrest = api.org("Pinecrest Medical")
    maria = api.contact(organization_id=harbour["id"])
    hannah = api.contact("Hannah Whitfield")
    # A deal at Pinecrest whose main contact works at Harbour: the deal's organization wins.
    deal = api.deal(pinecrest["id"], contact_id=maria["id"])
    assert api.activity(deal_id=deal["id"])["organization_name"] == "Pinecrest Medical"
    assert api.activity(contact_id=maria["id"])["organization_name"] == "Harbour Logistics"
    assert api.activity(contact_id=hannah["id"])["organization_name"] is None


def test_an_activity_is_on_exactly_one_contact_or_deal(client, records):
    for body in [
        {"kind": "note", "description": "Nowhere"},
        {
            "kind": "note",
            "description": "Both",
            "contact_id": records["contact"]["id"],
            "deal_id": records["deal"]["id"],
        },
    ]:
        response = client.post("/api/activities", json=body)
        assert response.status_code == 422
        assert response.json()["errors"] == {
            "record": "Log the activity on one contact or one deal"
        }
    response = client.post(
        "/api/activities", json={"kind": "note", "description": "Ghost", "deal_id": 999}
    )
    assert response.status_code == 422 and "deal_id" in response.json()["errors"]


def test_only_the_four_logged_types_can_be_logged(client, records):
    for kind in ["stage_change", "status_change", "fax"]:
        response = client.post(
            "/api/activities",
            json={"kind": kind, "description": "X", "contact_id": records["contact"]["id"]},
        )
        assert response.status_code == 422
        assert response.json()["errors"]["kind"] == "Choose a type: note, call, email or meeting"


def test_a_description_is_required(client, records):
    response = client.post(
        "/api/activities",
        json={"kind": "note", "description": "  ", "contact_id": records["contact"]["id"]},
    )
    assert response.status_code == 422
    assert response.json()["errors"] == {"description": "Enter a description"}


def test_when_it_happened_starts_as_now_and_comes_back_in_utc(api, records, fixed_clock):
    entry = api.activity(contact_id=records["contact"]["id"])
    expected = fixed_clock.now().astimezone(UTC)
    occurred = datetime.fromisoformat(entry["occurred_at"])
    assert occurred == expected
    assert occurred.utcoffset() == timedelta(0)


def test_a_time_with_an_offset_is_stored_in_utc(api, records):
    entry = api.activity(
        contact_id=records["contact"]["id"], occurred_at="2026-06-10T14:30:00+02:00"
    )
    occurred = datetime.fromisoformat(entry["occurred_at"])
    assert occurred == datetime(2026, 6, 10, 12, 30, tzinfo=UTC)
    assert occurred.utcoffset() == timedelta(0)


def test_an_optional_follow_up_can_be_marked_done(api, client, records, fixed_clock):
    no_follow_up = api.activity(contact_id=records["contact"]["id"])
    assert no_follow_up["follow_up_date"] is None and no_follow_up["follow_up_state"] is None
    due = (fixed_clock.today() + timedelta(days=2)).isoformat()
    entry = api.activity(deal_id=records["deal"]["id"], follow_up_date=due)
    assert entry["follow_up_state"] == "upcoming"
    done = api.ok(client.patch(f"/api/activities/{entry['id']}", json={"follow_up_done": True}))
    assert done["follow_up_done"] is True and done["follow_up_state"] == "done"


def test_edit_and_delete(api, client, records):
    entry = api.activity("Old words", kind="call", contact_id=records["contact"]["id"])
    edited = api.ok(
        client.patch(
            f"/api/activities/{entry['id']}",
            json={"description": "New words", "kind": "meeting", "follow_up_date": "2026-07-01"},
        )
    )
    assert (edited["description"], edited["kind"], edited["follow_up_date"]) == (
        "New words",
        "meeting",
        "2026-07-01",
    )
    cleared = api.ok(client.patch(f"/api/activities/{entry['id']}", json={"follow_up_date": None}))
    assert cleared["follow_up_date"] is None
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 204
    assert api.timeline("contacts", records["contact"]["id"]) == []
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 404


def test_entries_accountable_wrote_cant_be_edited_or_deleted(api, client, records):
    api.move(records["deal"]["id"], "won")
    entries = api.timeline("contacts", records["contact"]["id"])
    assert {e["kind"] for e in entries} == {"stage_change", "status_change"}
    for entry in entries:
        assert entry["is_system"] is True
        response = client.patch(f"/api/activities/{entry['id']}", json={"description": "Rewritten"})
        assert response.status_code == 409
        assert client.delete(f"/api/activities/{entry['id']}").status_code == 409
    assert len(api.timeline("contacts", records["contact"]["id"])) == 2
