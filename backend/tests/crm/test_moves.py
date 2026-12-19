"""Every move rule in docs/specs/deals.md, Rules."""

from datetime import timedelta

import pytest


@pytest.fixture
def org(api):
    return api.org()


def test_a_stage_change_resets_the_probability_to_the_stages_usual_one(api, org):
    deal = api.deal(org["id"])
    assert deal["stage"] == "new" and deal["probability"] == 10
    for stage, usual in [
        ("qualified", 25),
        ("proposal", 50),
        ("negotiation", 75),
        ("won", 100),
        ("lost", 0),
        ("new", 10),
    ]:
        assert api.move(deal["id"], stage)["probability"] == usual


def test_a_probability_set_by_hand_is_kept_until_the_stage_changes(api, org, client):
    deal = api.deal(org["id"], stage="proposal")
    api.ok(client.patch(f"/api/deals/{deal['id']}", json={"probability": 65}))
    api.ok(
        client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed", "value_cents": 500_000})
    )
    assert api.deal_now(deal["id"])["probability"] == 65
    api.move(deal["id"], "proposal", index=0)  # a move within the column isn't a stage change
    assert api.deal_now(deal["id"])["probability"] == 65
    assert api.move(deal["id"], "negotiation")["probability"] == 75


def test_a_new_deal_goes_to_the_top_of_its_column(api, org):
    for name in ["First", "Second", "Third"]:
        api.deal(org["id"], name=name)
    assert api.column("new") == ["Third", "Second", "First"]


def test_a_moved_deal_lands_at_the_top_when_no_place_is_chosen(api, org):
    a = api.deal(org["id"], name="A", stage="qualified")
    api.deal(org["id"], name="B", stage="qualified")
    c = api.deal(org["id"], name="C")
    api.move(c["id"], "qualified")
    assert api.column("qualified") == ["C", "B", "A"]
    assert api.column("new") == []
    assert [api.deal_now(i)["position"] for i in (c["id"], a["id"])] == [0, 2]


@pytest.mark.parametrize(
    "index, expected",
    [
        (0, ["X", "C", "B", "A"]),
        (1, ["C", "X", "B", "A"]),
        (2, ["C", "B", "X", "A"]),
        (3, ["C", "B", "A", "X"]),
        (99, ["C", "B", "A", "X"]),
    ],
)
def test_a_deal_lands_at_the_chosen_place_and_the_others_make_room(api, org, index, expected):
    for name in ["A", "B", "C"]:
        api.deal(org["id"], name=name, stage="proposal")
    x = api.deal(org["id"], name="X")
    api.deal(org["id"], name="Y")
    api.move(x["id"], "proposal", index=index)
    assert api.column("proposal") == expected
    board = api.get("/pipeline")
    proposal = next(c for c in board["columns"] if c["stage"] == "proposal")
    assert [d["position"] for d in proposal["deals"]] == [0, 1, 2, 3]
    new = next(c for c in board["columns"] if c["stage"] == "new")
    assert [d["position"] for d in new["deals"]] == [0]  # the column it left closed up


def test_a_deal_can_move_into_an_empty_column(api, org):
    deal = api.deal(org["id"], name="Lonely")
    api.move(deal["id"], "negotiation", index=3)
    assert api.column("negotiation") == ["Lonely"]
    assert api.deal_now(deal["id"])["position"] == 0


def test_a_move_within_a_column_changes_only_positions_and_writes_no_entry(api, org):
    for name in ["A", "B", "C", "D"]:
        api.deal(org["id"], name=name)
    # The column reads D, C, B, A. Move A to the top, then D to the bottom.
    a = next(d for d in api.get("/deals") if d["name"] == "A")
    api.move(a["id"], "new", index=0)
    assert api.column("new") == ["A", "D", "C", "B"]
    d = next(x for x in api.get("/deals") if x["name"] == "D")
    api.move(d["id"], "new", index=3)
    assert api.column("new") == ["A", "C", "B", "D"]
    api.move(d["id"], "new", index=1)
    assert api.column("new") == ["A", "D", "C", "B"]
    assert api.timeline("deals", a["id"]) == []
    assert api.timeline("deals", d["id"]) == []


def test_furthest_stage_only_goes_forward(api, org):
    deal = api.deal(org["id"])
    assert deal["furthest_stage"] == "new"
    assert api.move(deal["id"], "proposal")["furthest_stage"] == "proposal"
    assert api.move(deal["id"], "qualified")["furthest_stage"] == "proposal"
    assert api.move(deal["id"], "lost")["furthest_stage"] == "proposal"
    assert api.move(deal["id"], "negotiation")["furthest_stage"] == "negotiation"
    assert api.move(deal["id"], "won")["furthest_stage"] == "won"
    assert api.move(deal["id"], "new")["furthest_stage"] == "won"


def test_won_and_lost_set_the_close_date_to_today(api, org, fixed_clock):
    later = (fixed_clock.today() + timedelta(days=60)).isoformat()
    won = api.deal(org["id"], name="Won one", close_date=later)
    lost = api.deal(org["id"], name="Lost one", close_date=later)
    assert api.move(won["id"], "won")["close_date"] == fixed_clock.today().isoformat()
    assert api.move(lost["id"], "lost")["close_date"] == fixed_clock.today().isoformat()


def test_the_close_date_can_be_edited_after_a_win(api, org, client):
    deal = api.deal(org["id"])
    api.move(deal["id"], "won")
    edited = api.ok(client.patch(f"/api/deals/{deal['id']}", json={"close_date": "2026-05-02"}))
    assert edited["close_date"] == "2026-05-02"


def test_moving_to_another_open_stage_keeps_the_close_date(api, org):
    deal = api.deal(org["id"], close_date="2026-09-30")
    assert api.move(deal["id"], "proposal")["close_date"] == "2026-09-30"


def test_won_makes_the_main_contact_a_customer_with_one_entry(api, org):
    contact = api.contact(organization_id=org["id"], status="lead")
    deal = api.deal(org["id"], contact_id=contact["id"], stage="negotiation")
    api.move(deal["id"], "won")
    assert api.get(f"/contacts/{contact['id']}")["status"] == "customer"
    status_entries = [
        e for e in api.timeline("contacts", contact["id"]) if e["kind"] == "status_change"
    ]
    assert len(status_entries) == 1
    entry = status_entries[0]
    assert entry["description"] == "Status changed from Lead to Customer"
    assert (entry["from_value"], entry["to_value"]) == ("lead", "customer")
    assert entry["contact_id"] == contact["id"] and entry["deal_id"] is None


def test_won_from_qualified_names_the_old_status(api, org):
    contact = api.contact(status="qualified")
    deal = api.deal(org["id"], contact_id=contact["id"])
    api.move(deal["id"], "won")
    entries = [e for e in api.timeline("contacts", contact["id"]) if e["kind"] == "status_change"]
    assert entries[0]["description"] == "Status changed from Qualified to Customer"


def test_won_does_nothing_to_a_contact_who_is_already_a_customer(api, org):
    contact = api.contact(status="customer")
    deal = api.deal(org["id"], contact_id=contact["id"])
    api.move(deal["id"], "won")
    assert [
        e for e in api.timeline("contacts", contact["id"]) if e["kind"] == "status_change"
    ] == []


def test_won_with_no_main_contact_changes_no_contact(api, org):
    bystander = api.contact(name="Bystander", organization_id=org["id"])
    deal = api.deal(org["id"])
    api.move(deal["id"], "won")
    assert api.get(f"/contacts/{bystander['id']}")["status"] == "lead"


def test_the_contact_stays_a_customer_if_the_deal_leaves_won(api, org):
    contact = api.contact()
    deal = api.deal(org["id"], contact_id=contact["id"])
    api.move(deal["id"], "won")
    api.move(deal["id"], "negotiation")
    assert api.get(f"/contacts/{contact['id']}")["status"] == "customer"
    api.move(deal["id"], "won")
    assert (
        len([e for e in api.timeline("contacts", contact["id"]) if e["kind"] == "status_change"])
        == 1
    )


def test_the_lost_reason_is_saved_and_appears_in_the_entry(api, org):
    deal = api.deal(org["id"], stage="negotiation")
    moved = api.move(deal["id"], "lost", lost_reason="  chose a cheaper supplier ")
    assert moved["lost_reason"] == "chose a cheaper supplier"
    entry = api.timeline("deals", deal["id"])[0]
    assert (
        entry["description"] == "Moved from Negotiation to Lost. Reason: chose a cheaper supplier"
    )
    assert (entry["kind"], entry["from_value"], entry["to_value"]) == (
        "stage_change",
        "negotiation",
        "lost",
    )


def test_a_blank_reason_writes_the_entry_without_one(api, org):
    deal = api.deal(org["id"], stage="proposal")
    assert api.move(deal["id"], "lost", lost_reason="   ")["lost_reason"] is None
    assert api.timeline("deals", deal["id"])[0]["description"] == "Moved from Proposal to Lost"


def test_the_reason_is_cleared_on_leaving_lost_and_the_timeline_keeps_it(api, org):
    deal = api.deal(org["id"])
    api.move(deal["id"], "lost", lost_reason="Budget moved to next year")
    assert api.move(deal["id"], "qualified")["lost_reason"] is None
    descriptions = [e["description"] for e in api.timeline("deals", deal["id"])]
    assert descriptions == [
        "Moved from Lost to Qualified",
        "Moved from New to Lost. Reason: Budget moved to next year",
    ]


def test_a_reason_given_for_an_open_stage_is_ignored(api, org):
    deal = api.deal(org["id"])
    assert api.move(deal["id"], "proposal", lost_reason="Not relevant")["lost_reason"] is None
    assert api.timeline("deals", deal["id"])[0]["description"] == "Moved from New to Proposal"


def test_each_stage_change_writes_one_entry(api, org):
    deal = api.deal(org["id"])
    api.move(deal["id"], "qualified")
    api.move(deal["id"], "proposal")
    descriptions = [e["description"] for e in api.timeline("deals", deal["id"])]
    assert descriptions == ["Moved from Qualified to Proposal", "Moved from New to Qualified"]


def test_a_deal_created_at_won_makes_its_contact_a_customer_and_writes_no_moved_entry(
    api, org, fixed_clock
):
    contact = api.contact()
    deal = api.deal(org["id"], contact_id=contact["id"], stage="won")
    assert deal["probability"] == 100 and deal["furthest_stage"] == "won"
    assert deal["close_date"] == fixed_clock.today().isoformat()
    assert api.timeline("deals", deal["id"]) == []
    assert api.get(f"/contacts/{contact['id']}")["status"] == "customer"
    assert [e["kind"] for e in api.timeline("contacts", contact["id"])] == ["status_change"]


def test_a_deal_created_at_lost_can_have_a_reason(api, org):
    deal = api.deal(org["id"], stage="lost", lost_reason="Went quiet", probability=40)
    assert (deal["lost_reason"], deal["probability"], deal["furthest_stage"]) == (
        "Went quiet",
        0,
        "new",
    )
    assert api.timeline("deals", deal["id"]) == []


def test_a_missing_deal_or_unknown_stage_is_refused(api, client, org):
    assert client.post("/api/deals/999/move", json={"stage": "won"}).status_code == 404
    deal = api.deal(org["id"])
    response = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "maybe"})
    assert response.status_code == 422
    assert response.json()["errors"]["stage"] == "Choose a stage"
