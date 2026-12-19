"""Search: part of a name, any case, in the spec's order, at most 5 of each kind."""

import pytest


def _names(results: dict, kind: str) -> list[str]:
    return [match["name"] for match in results[kind]["matches"]]


@pytest.fixture
def find(api):
    def search(text: str) -> dict:
        return api.ok(api.client.get("/api/search", params={"q": text}))

    return search


def test_it_finds_each_kind_by_part_of_a_name_in_any_case(api, find):
    org = api.org("Harbour Logistics")
    api.contact("Maria Harbison", organization_id=org["id"])
    api.deal(org["id"], name="Harbour Logistics support renewal")
    results = find("HARB")
    assert _names(results, "organizations") == ["Harbour Logistics"]
    assert _names(results, "contacts") == ["Maria Harbison"]
    assert _names(results, "deals") == ["Harbour Logistics support renewal"]


def test_the_text_matches_as_one_piece_after_trimming(api, find):
    org = api.org("Harbour Logistics")
    api.deal(org["id"], name="Harbour Logistics support renewal")
    assert _names(find("  logistics sup "), "deals") == ["Harbour Logistics support renewal"]
    assert find("renewal harbour")["deals"] == {"total": 0, "matches": []}


def test_it_ignores_case_for_accented_letters_but_not_accents(api, find):
    api.contact("Émile Durand")
    assert _names(find("émile"), "contacts") == ["Émile Durand"]
    assert _names(find("ÉMILE"), "contacts") == ["Émile Durand"]
    assert _names(find("emile"), "contacts") == []


def test_percent_and_underscore_match_only_themselves(api, find):
    for name in ("50% Off Outlet", "50 Percent Outlet", "Data_Works", "DataXWorks"):
        api.org(name)
    assert _names(find("50%"), "organizations") == ["50% Off Outlet"]
    assert _names(find("a_w"), "organizations") == ["Data_Works"]


def test_names_that_start_with_the_text_come_first_then_a_to_z(api, find):
    for name in ("Brightnorth", "Northwind", "acme north", "North Star"):
        api.org(name)
    assert _names(find("north"), "organizations") == [
        "North Star",
        "Northwind",
        "acme north",
        "Brightnorth",
    ]


def test_at_most_five_of_each_kind_with_the_count_in_all(api, find):
    for n in range(7):
        api.contact(f"Tester {n}")
    contacts = find("tester")["contacts"]
    assert contacts["total"] == 7
    assert _names({"contacts": contacts}, "contacts") == [f"Tester {n}" for n in range(5)]


@pytest.mark.parametrize("text", ["", "h", "  h  "])
def test_fewer_than_two_characters_gets_empty_groups(api, find, text):
    api.org("Harbour Logistics")
    empty = {"total": 0, "matches": []}
    assert find(text) == {"organizations": empty, "contacts": empty, "deals": empty}


def test_each_match_carries_what_its_second_line_needs(api, find):
    org = api.org("Harbour Logistics", industry="Logistics")
    api.contact("Maria Harbison", organization_id=org["id"], job_title="Buyer")
    api.contact("Harry Alone")
    api.deal(org["id"], name="Harbour renewal", stage="proposal")
    results = find("har")
    assert results["organizations"]["matches"] == [
        {"id": org["id"], "name": "Harbour Logistics", "industry": "Logistics"}
    ]
    contacts = results["contacts"]["matches"]
    assert [(c["name"], c["job_title"], c["organization_name"]) for c in contacts] == [
        ("Harry Alone", None, None),
        ("Maria Harbison", "Buyer", "Harbour Logistics"),
    ]
    deal = results["deals"]["matches"][0]
    assert (deal["organization_name"], deal["stage"]) == ("Harbour Logistics", "proposal")
