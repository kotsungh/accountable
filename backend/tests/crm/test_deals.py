from datetime import timedelta

import pytest


@pytest.fixture
def org(api):
    return api.org()


def test_an_organization_is_required(client):
    response = client.post("/api/deals", json={"name": "No org", "value_cents": 100})
    assert response.status_code == 422
    assert response.json()["errors"] == {"organization_id": "Choose an organization"}
    response = client.post(
        "/api/deals", json={"name": "Bad org", "organization_id": 999, "value_cents": 100}
    )
    assert response.status_code == 422
    assert response.json()["errors"] == {"organization_id": "Choose an organization"}


def test_an_organization_cant_be_removed_from_a_deal(api, client, org):
    deal = api.deal(org["id"])
    response = client.patch(f"/api/deals/{deal['id']}", json={"organization_id": None})
    assert response.status_code == 422
    assert response.json()["errors"] == {"organization_id": "Choose an organization"}


def test_the_main_contact_is_optional(api, client, org):
    deal = api.deal(org["id"])
    assert deal["contact_id"] is None and deal["contact_name"] is None
    contact = api.contact()
    edited = api.ok(client.patch(f"/api/deals/{deal['id']}", json={"contact_id": contact["id"]}))
    assert edited["contact_name"] == "Maria Lopez"
    cleared = api.ok(client.patch(f"/api/deals/{deal['id']}", json={"contact_id": None}))
    assert cleared["contact_id"] is None
    response = client.patch(f"/api/deals/{deal['id']}", json={"contact_id": 999})
    assert response.status_code == 422 and "contact_id" in response.json()["errors"]


def test_errors_for_several_fields_come_back_together(client):
    response = client.post("/api/deals", json={"name": "", "value_cents": -100})
    errors = response.json()["errors"]
    assert errors["name"] == "Enter a name"
    assert errors["organization_id"] == "Choose an organization"
    assert errors["value_cents"] == "Enter a value of $0 or more"


@pytest.mark.parametrize(
    "value, message",
    [
        (-100, "Enter a value of $0 or more"),
        (150, "Enter the value in whole US dollars"),
        (1.5, "Enter the value in whole US dollars"),
        ("lots", "Enter the value in whole US dollars"),
    ],
)
def test_the_value_is_zero_or_more_whole_dollars(client, org, value, message):
    response = client.post(
        "/api/deals", json={"name": "X", "organization_id": org["id"], "value_cents": value}
    )
    assert response.status_code == 422
    assert response.json()["errors"]["value_cents"] == message


def test_a_value_of_zero_and_large_values_are_fine(api, org):
    assert api.deal(org["id"], name="Free", value_cents=0)["value_cents"] == 0
    assert (
        api.deal(org["id"], name="Big", value_cents=15_000_000_000)["value_cents"] == 15_000_000_000
    )
    assert (
        api.deal(org["id"], name="Biggest", value_cents=100_000_000_000)["value_cents"]
        == 100_000_000_000
    )


@pytest.mark.parametrize("value", [100_000_000_100, 10**20, 1e30])
def test_a_value_over_1_billion_dollars_is_a_field_error_not_a_crash(client, org, value):
    response = client.post(
        "/api/deals", json={"name": "X", "organization_id": org["id"], "value_cents": value}
    )
    assert response.status_code == 422
    assert response.json()["errors"]["value_cents"] == "Enter a value of $1,000,000,000 or less"


@pytest.mark.parametrize("probability", [-1, 101, 50.5, "high"])
def test_the_probability_is_0_to_100(client, org, probability):
    response = client.post(
        "/api/deals",
        json={
            "name": "X",
            "organization_id": org["id"],
            "value_cents": 100,
            "probability": probability,
        },
    )
    assert response.status_code == 422
    assert response.json()["errors"]["probability"] == "Enter a probability from 0 to 100"


def test_a_new_deal_takes_its_stages_probability(api, org):
    for stage, usual in [
        ("new", 10),
        ("qualified", 25),
        ("proposal", 50),
        ("negotiation", 75),
        ("won", 100),
        ("lost", 0),
    ]:
        assert api.deal(org["id"], name=stage, stage=stage)["probability"] == usual


def test_an_open_deal_can_be_created_with_its_own_probability(api, org):
    assert api.deal(org["id"], stage="proposal", probability=60)["probability"] == 60


def test_a_new_deal_closes_30_days_from_today_by_default(api, org, fixed_clock):
    assert (
        api.deal(org["id"])["close_date"] == (fixed_clock.today() + timedelta(days=30)).isoformat()
    )


def test_the_list_has_names_expected_revenue_and_the_late_flag(api, org, fixed_clock):
    contact = api.contact()
    today = fixed_clock.today()
    api.deal(
        org["id"],
        name="Late",
        contact_id=contact["id"],
        value_cents=4_800_000,
        stage="proposal",
        close_date=(today - timedelta(days=1)).isoformat(),
    )
    api.deal(org["id"], name="Due today", value_cents=1_000_000, close_date=today.isoformat())
    lost = api.deal(org["id"], name="Lost long ago", value_cents=500_000)
    api.move(lost["id"], "lost")
    rows = {d["name"]: d for d in api.get("/deals")}
    late = rows["Late"]
    assert (late["organization_name"], late["contact_name"]) == ("Harbour Logistics", "Maria Lopez")
    assert late["expected_revenue_cents"] == 2_400_000
    assert late["is_late"] is True
    assert rows["Due today"]["is_late"] is False
    assert rows["Due today"]["expected_revenue_cents"] == 100_000


def test_closed_deals_are_never_late(api, org, client, fixed_clock):
    deal = api.deal(org["id"])
    api.move(deal["id"], "won")
    past = (fixed_clock.today() - timedelta(days=40)).isoformat()
    edited = api.ok(client.patch(f"/api/deals/{deal['id']}", json={"close_date": past}))
    assert edited["is_late"] is False


def test_an_edit_that_changes_the_stage_follows_the_move_rules(api, client, org, fixed_clock):
    contact = api.contact()
    first = api.deal(org["id"], name="Already there", stage="won")
    deal = api.deal(
        org["id"],
        name="Edited",
        contact_id=contact["id"],
        stage="negotiation",
        close_date="2026-09-01",
    )
    edited = api.ok(
        client.patch(
            f"/api/deals/{deal['id']}",
            json={"stage": "won", "close_date": "2026-09-01", "name": "Edited and won"},
        )
    )
    assert (edited["stage"], edited["probability"], edited["furthest_stage"]) == ("won", 100, "won")
    assert edited["close_date"] == fixed_clock.today().isoformat()
    assert edited["name"] == "Edited and won"
    assert api.column("won") == ["Edited and won", "Already there"]
    assert api.timeline("deals", deal["id"])[0]["description"] == "Moved from Negotiation to Won"
    assert api.get(f"/contacts/{contact['id']}")["status"] == "customer"
    assert first["id"] != deal["id"]


def test_an_edit_to_lost_saves_the_reason(api, client, org):
    deal = api.deal(org["id"], stage="proposal")
    edited = api.ok(
        client.patch(
            f"/api/deals/{deal['id']}",
            json={"stage": "lost", "lost_reason": "Chose a cheaper supplier"},
        )
    )
    assert edited["lost_reason"] == "Chose a cheaper supplier"
    assert (
        api.timeline("deals", deal["id"])[0]["description"]
        == "Moved from Proposal to Lost. Reason: Chose a cheaper supplier"
    )
    again = api.ok(client.patch(f"/api/deals/{deal['id']}", json={"lost_reason": "Budget cut"}))
    assert again["lost_reason"] == "Budget cut"
    assert len(api.timeline("deals", deal["id"])) == 1


def test_an_edit_with_a_new_stage_and_probability_keeps_the_probability(api, client, org):
    deal = api.deal(org["id"])
    edited = api.ok(
        client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal", "probability": 60})
    )
    assert edited["probability"] == 60


def test_closed_deals_keep_their_fixed_probability(api, client, org):
    deal = api.deal(org["id"], stage="won")
    assert (
        api.ok(client.patch(f"/api/deals/{deal['id']}", json={"probability": 30}))["probability"]
        == 100
    )


def test_an_edit_that_keeps_the_stage_writes_no_entry(api, client, org):
    deal = api.deal(org["id"], stage="qualified")
    api.ok(
        client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified", "value_cents": 200})
    )
    assert api.timeline("deals", deal["id"]) == []
