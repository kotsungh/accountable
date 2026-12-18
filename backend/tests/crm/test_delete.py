"""The delete counts for each kind of record, and that deleting does exactly what they said."""

import pytest


@pytest.fixture
def harbour(api):
    """An organization with 5 contacts, 3 deals with 14 activities between them, and things elsewhere."""
    org = api.org("Harbour Logistics")
    other = api.org("Kestrel Pharmacies")
    people = [api.contact(f"Person {i}", organization_id=org["id"]) for i in range(5)]
    outsider = api.contact("Outsider", organization_id=other["id"])
    deals = [
        api.deal(org["id"], name=f"Harbour deal {i}", contact_id=people[i]["id"]) for i in range(3)
    ]
    for deal, count in zip(deals, [6, 5, 3]):
        for i in range(count):
            api.activity(f"Note {i}", kind="note", deal_id=deal["id"])
    api.activity("On a person", kind="call", contact_id=people[0]["id"])
    other_deal = api.deal(other["id"], name="Kestrel deal", contact_id=outsider["id"])
    api.activity("Kestrel note", kind="note", deal_id=other_deal["id"])
    return {"org": org, "other": other, "people": people, "deals": deals, "other_deal": other_deal}


def test_organization_counts(api, harbour):
    impact = api.get(f"/organizations/{harbour['org']['id']}/delete-impact")
    assert impact == {
        "name": "Harbour Logistics",
        "deal_count": 3,
        "activity_count": 14,
        "contact_count": 5,
    }


def test_deleting_an_organization_does_what_the_counts_said(api, client, harbour):
    org_id = harbour["org"]["id"]
    assert client.delete(f"/api/organizations/{org_id}").status_code == 204
    assert client.get(f"/api/organizations/{org_id}").status_code == 404
    # Its deals and their activities are gone.
    assert [d["name"] for d in api.get("/deals")] == ["Kestrel deal"]
    for deal in harbour["deals"]:
        assert client.get(f"/api/deals/{deal['id']}").status_code == 404
    # Its contacts stay, with no organization, and their own activities stay too.
    for person in harbour["people"]:
        contact = api.get(f"/contacts/{person['id']}")
        assert contact["organization_id"] is None and contact["organization_name"] is None
    assert [e["description"] for e in api.timeline("contacts", harbour["people"][0]["id"])] == [
        "On a person"
    ]
    # Nothing else changed.
    assert len(api.timeline("deals", harbour["other_deal"]["id"])) == 1
    assert len(api.get("/contacts")) == 6


def test_contact_counts(api, org_with_maria):
    maria = org_with_maria["maria"]
    impact = api.get(f"/contacts/{maria['id']}/delete-impact")
    assert impact == {
        "name": "Maria Lopez",
        "activity_count": 6,
        "deal_count": 2,
        "contact_count": None,
    }


@pytest.fixture
def org_with_maria(api):
    org = api.org()
    maria = api.contact("Maria Lopez", organization_id=org["id"])
    deals = [api.deal(org["id"], name=f"Maria deal {i}", contact_id=maria["id"]) for i in range(2)]
    for i in range(6):
        api.activity(f"Spoke to Maria {i}", contact_id=maria["id"])
    api.activity("On the deal", kind="note", deal_id=deals[0]["id"])
    return {"org": org, "maria": maria, "deals": deals}


def test_deleting_a_contact_does_what_the_counts_said(api, client, org_with_maria):
    maria = org_with_maria["maria"]
    assert client.delete(f"/api/contacts/{maria['id']}").status_code == 204
    assert client.get(f"/api/contacts/{maria['id']}").status_code == 404
    # Their deals stay, with no main contact, and keep their own activities.
    for deal in org_with_maria["deals"]:
        now = api.deal_now(deal["id"])
        assert now["contact_id"] is None and now["contact_name"] is None
    assert [e["description"] for e in api.timeline("deals", org_with_maria["deals"][0]["id"])] == [
        "On the deal"
    ]
    # The activities logged on them are gone.
    dashboard = api.get("/dashboard")
    assert all(e["contact_id"] != maria["id"] for e in dashboard["recent"])


def test_deal_counts_include_its_changes_of_stage(api, org_with_maria):
    deal = org_with_maria["deals"][0]
    api.move(deal["id"], "proposal")
    api.move(deal["id"], "negotiation")
    impact = api.get(f"/deals/{deal['id']}/delete-impact")
    assert impact == {
        "name": "Maria deal 0",
        "activity_count": 3,
        "deal_count": None,
        "contact_count": None,
    }


def test_deleting_a_deal_does_what_the_counts_said(api, client, org_with_maria):
    deal, other = org_with_maria["deals"]
    api.move(deal["id"], "won")  # writes a stage change and a status change on Maria
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404
    maria_timeline = api.timeline("contacts", org_with_maria["maria"]["id"])
    assert all(e["deal_id"] != deal["id"] for e in maria_timeline)
    # The status change was on Maria, not the deal, so it stays.
    assert any(e["kind"] == "status_change" for e in maria_timeline)
    # The deal that's left closes up its column.
    assert api.deal_now(other["id"])["position"] == 0


def test_counts_of_zero(api):
    org = api.org("Empty Co")
    assert api.get(f"/organizations/{org['id']}/delete-impact") == {
        "name": "Empty Co",
        "deal_count": 0,
        "activity_count": 0,
        "contact_count": 0,
    }


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals"])
def test_missing_records_get_404(client, kind):
    assert client.get(f"/api/{kind}/999/delete-impact").status_code == 404
    assert client.delete(f"/api/{kind}/999").status_code == 404


def test_deleting_an_organization_closes_up_the_columns_its_deals_leave(api, client):
    kept = api.org("Kestrel Pharmacies")
    gone = api.org("Harbour Logistics")
    api.deal(kept["id"], name="Bottom")
    api.deal(gone["id"], name="Middle")
    api.deal(kept["id"], name="Top")
    assert api.column("new") == ["Top", "Middle", "Bottom"]
    assert client.delete(f"/api/organizations/{gone['id']}").status_code == 204
    board = api.get("/pipeline")
    cards = next(c["deals"] for c in board["columns"] if c["stage"] == "new")
    assert [(d["name"], d["position"]) for d in cards] == [("Top", 0), ("Bottom", 1)]
