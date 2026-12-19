from datetime import UTC, date, datetime

import pytest

from backend import clock

# 23:30 in London's winter is already tomorrow in Auckland, and still this evening in Los Angeles.
LATE_EVENING_UTC = datetime(2026, 12, 16, 23, 30, tzinfo=UTC)


@pytest.mark.parametrize(
    ("zone", "today"),
    [
        ("Pacific/Auckland", "2026-12-17"),
        ("America/Los_Angeles", "2026-12-16"),
        ("Europe/London", "2026-12-16"),
        (None, "2026-12-16"),
        ("Mars/Olympus_Mons", "2026-12-16"),
        ("../../etc/passwd", "2026-12-16"),
    ],
)
def test_today_is_worked_out_in_the_zone_the_request_sent(client, fixed_clock, zone, today):
    fixed_clock.set(LATE_EVENING_UTC)
    headers = {"X-Time-Zone": zone} if zone else {}
    assert client.get("/api/dashboard", headers=headers).json()["today"] == today


def test_just_after_midnight_utc_it_is_still_yesterday_to_the_west(client, fixed_clock):
    fixed_clock.set(datetime(2026, 12, 17, 0, 30, tzinfo=UTC))
    west = client.get("/api/dashboard", headers={"X-Time-Zone": "America/New_York"})
    assert west.json()["today"] == "2026-12-16"
    assert client.get("/api/dashboard").json()["today"] == "2026-12-17"


def test_a_move_to_won_closes_on_the_movers_own_date(api, fixed_clock):
    fixed_clock.set(LATE_EVENING_UTC)
    org = api.org()
    deal = api.deal(org["id"])
    response = api.client.post(
        f"/api/deals/{deal['id']}/move",
        json={"stage": "won"},
        headers={"X-Time-Zone": "Pacific/Auckland"},
    )
    assert response.json()["close_date"] == "2026-12-17"


def test_a_naive_moment_is_taken_in_the_zone_in_use(fixed_clock):
    fixed_clock.set(datetime(2026, 6, 17, 10, 0))
    assert clock.now() == datetime(2026, 6, 17, 10, 0, tzinfo=UTC)
    with clock.time_zone("Asia/Tokyo"):
        assert clock.today() == date(2026, 6, 17)
        assert clock.utc_now() == datetime(2026, 6, 17, 1, 0, tzinfo=UTC)
        assert clock.local_date(datetime(2026, 6, 17, 20, 0, tzinfo=UTC)) == date(2026, 6, 18)
    assert clock.zone() == UTC


def test_the_real_clock_is_used_when_not_fixed():
    clock.set_now(None)
    before = datetime.now(UTC)
    assert before <= clock.utc_now() <= datetime.now(UTC)
