from datetime import timedelta

from backend.crm import rules


def _columns(api):
    return {c["stage"]: c for c in api.get("/pipeline")["columns"]}


def test_every_open_deal_shows_and_only_the_last_90_days_of_closed_ones(api, client, fixed_clock):
    org = api.org()
    today = fixed_clock.today()
    for i, stage in enumerate(rules.OPEN_STAGES):
        api.deal(
            org["id"],
            name=f"Open {stage}",
            stage=stage,
            close_date=(today - timedelta(days=400 + i)).isoformat(),
        )
    for stage in ("won", "lost"):
        for days in (0, 90, 91):
            deal = api.deal(org["id"], name=f"{stage} {days} days ago", stage=stage)
            api.ok(
                client.patch(
                    f"/api/deals/{deal['id']}",
                    json={"close_date": (today - timedelta(days=days)).isoformat()},
                )
            )
    columns = _columns(api)
    assert [c for c in columns] == list(rules.STAGES)
    for stage in rules.OPEN_STAGES:
        assert [d["name"] for d in columns[stage]["deals"]] == [f"Open {stage}"]
    for stage in ("won", "lost"):
        names = {d["name"] for d in columns[stage]["deals"]}
        assert names == {f"{stage} 0 days ago", f"{stage} 90 days ago"}
    assert api.get("/pipeline")["closed_since"] == (today - timedelta(days=90)).isoformat()


def test_cards_are_in_position_order(api):
    org = api.org()
    for name in ["A", "B", "C"]:
        api.deal(org["id"], name=name, stage="proposal")
    b = next(d for d in api.get("/deals") if d["name"] == "B")
    api.move(b["id"], "proposal", index=2)
    assert api.column("proposal") == ["C", "A", "B"]


def test_each_column_and_the_board_have_the_right_totals(api, fixed_clock):
    org = api.org()
    yesterday = (fixed_clock.today() - timedelta(days=1)).isoformat()
    api.deal(org["id"], name="N1", value_cents=1_000_000)
    api.deal(org["id"], name="N2", value_cents=500_000, close_date=yesterday)
    api.deal(org["id"], name="P1", value_cents=4_800_000, stage="proposal")
    api.deal(org["id"], name="G1", value_cents=2_000_000, stage="negotiation", probability=80)
    api.deal(org["id"], name="W1", value_cents=3_000_000, stage="won")
    api.deal(org["id"], name="L1", value_cents=7_000_000, stage="lost")
    columns = _columns(api)
    assert (
        columns["new"]["count"],
        columns["new"]["value_cents"],
        columns["new"]["expected_revenue_cents"],
    ) == (2, 1_500_000, 150_000)
    assert columns["qualified"] == {
        **columns["qualified"],
        "count": 0,
        "value_cents": 0,
        "expected_revenue_cents": 0,
    }
    assert (columns["proposal"]["value_cents"], columns["proposal"]["expected_revenue_cents"]) == (
        4_800_000,
        2_400_000,
    )
    assert columns["negotiation"]["expected_revenue_cents"] == 1_600_000
    assert (columns["won"]["count"], columns["won"]["value_cents"]) == (1, 3_000_000)
    assert (columns["lost"]["count"], columns["lost"]["value_cents"]) == (1, 7_000_000)
    totals = api.get("/pipeline")["totals"]
    assert totals == {
        "open_count": 4,
        "open_value_cents": 8_300_000,
        "expected_revenue_cents": 150_000 + 2_400_000 + 1_600_000,
        "late_count": 1,
    }
    late = [d["name"] for c in columns.values() for d in c["deals"] if d["is_late"]]
    assert late == ["N2"]


def test_a_place_in_won_counts_only_the_cards_shown(api, client, fixed_clock):
    org = api.org()
    old = api.deal(org["id"], name="Old win", stage="won")
    api.ok(
        client.patch(
            f"/api/deals/{old['id']}",
            json={"close_date": (fixed_clock.today() - timedelta(days=200)).isoformat()},
        )
    )
    api.deal(org["id"], name="Recent win", stage="won")
    mover = api.deal(org["id"], name="Mover")
    api.move(mover["id"], "won", index=1)
    assert api.column("won") == ["Recent win", "Mover"]
