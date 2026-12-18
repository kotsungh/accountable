from fastapi.testclient import TestClient

from backend import db
from backend.main import create_app


def test_changes_are_all_there_after_a_restart(api, client):
    org = api.org("Harbour Logistics")
    contact = api.contact(organization_id=org["id"])
    deal = api.deal(org["id"], contact_id=contact["id"], name="Store rollout")
    api.move(deal["id"], "won")
    api.activity("Called about the rollout", contact_id=contact["id"], follow_up_date="2026-06-20")
    gone = api.org("Gone Co")
    client.delete(f"/api/organizations/{gone['id']}")
    before = {
        path: client.get(path).json()
        for path in (
            "/api/organizations",
            "/api/contacts",
            "/api/deals",
            f"/api/contacts/{contact['id']}/timeline",
            "/api/dashboard",
        )
    }

    client.__exit__(None, None, None)
    db.dispose_engine()  # as when the app stops

    with TestClient(create_app()) as restarted:
        after = {path: restarted.get(path).json() for path in before}
    assert after == before
    assert after["/api/deals"][0]["stage"] == "won"
    assert after["/api/contacts"][0]["status"] == "customer"
