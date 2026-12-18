from datetime import timedelta

import pytest


@pytest.fixture
def setup(api):
    org = api.org()
    maria = api.contact("Maria Lopez", organization_id=org["id"])
    sam = api.contact("Sam Adeyemi", organization_id=org["id"])
    deal = api.deal(org["id"], name="Store rollout", contact_id=maria["id"])
    return {"org": org, "maria": maria, "sam": sam, "deal": deal}


def _at(hours_ago: int, fixed_clock) -> str:
    return (fixed_clock.now() - timedelta(hours=hours_ago)).isoformat()


def test_newest_first_then_newest_id(api, setup, fixed_clock):
    deal_id = setup["deal"]["id"]
    api.activity("Oldest", deal_id=deal_id, occurred_at=_at(48, fixed_clock))
    api.activity("Same time, first", deal_id=deal_id, occurred_at=_at(5, fixed_clock))
    api.activity("Same time, second", deal_id=deal_id, occurred_at=_at(5, fixed_clock))
    api.activity("Newest", deal_id=deal_id, occurred_at=_at(1, fixed_clock))
    assert [e["description"] for e in api.timeline("deals", deal_id)] == [
        "Newest",
        "Same time, second",
        "Same time, first",
        "Oldest",
    ]


def test_a_contacts_timeline_includes_their_deals_entries_naming_each_deal(api, setup, fixed_clock):
    maria, deal = setup["maria"], setup["deal"]
    api.activity("Called Maria", contact_id=maria["id"], occurred_at=_at(3, fixed_clock))
    api.activity(
        "Sent the proposal", kind="email", deal_id=deal["id"], occurred_at=_at(2, fixed_clock)
    )
    api.move(deal["id"], "proposal")
    other = api.deal(setup["org"]["id"], name="Not Maria's")
    api.activity("Unrelated", deal_id=other["id"])
    api.activity("Spoke to Sam", contact_id=setup["sam"]["id"])

    entries = api.timeline("contacts", maria["id"])
    assert [e["description"] for e in entries] == [
        "Moved from New to Proposal",
        "Sent the proposal",
        "Called Maria",
    ]
    assert [e["deal_name"] for e in entries] == ["Store rollout", "Store rollout", None]
    assert entries[0]["deal_id"] == deal["id"]


def test_a_deals_timeline_shows_only_its_own_entries(api, setup):
    api.activity("On Maria", contact_id=setup["maria"]["id"])
    api.activity("On the deal", deal_id=setup["deal"]["id"])
    assert [e["description"] for e in api.timeline("deals", setup["deal"]["id"])] == ["On the deal"]


def test_a_change_of_main_contact_moves_the_deals_entries(api, client, setup):
    deal = setup["deal"]
    api.activity("On the deal", deal_id=deal["id"])
    api.ok(client.patch(f"/api/deals/{deal['id']}", json={"contact_id": setup["sam"]["id"]}))
    assert api.timeline("contacts", setup["maria"]["id"]) == []
    assert [e["description"] for e in api.timeline("contacts", setup["sam"]["id"])] == [
        "On the deal"
    ]


def test_missing_records_have_no_timeline(client):
    assert client.get("/api/contacts/999/timeline").status_code == 404
    assert client.get("/api/deals/999/timeline").status_code == 404
