def test_add_read_edit_and_delete(api, client):
    created = api.org(
        "Harbour Logistics",
        website="harbourlogistics.example",
        industry="Logistics",
        notes="Three depots",
    )
    assert created["name"] == "Harbour Logistics"
    assert created["website"] == "harbourlogistics.example"
    assert created["contacts"] == [] and created["deals"] == []
    org_id = created["id"]

    read = api.get(f"/organizations/{org_id}")
    assert (read["industry"], read["notes"]) == ("Logistics", "Three depots")

    edited = api.ok(
        client.patch(f"/api/organizations/{org_id}", json={"name": "Harbour Freight", "notes": ""})
    )
    assert edited["name"] == "Harbour Freight"
    assert edited["notes"] is None  # a blank field is saved as empty
    assert edited["industry"] == "Logistics"  # fields not sent stay as they were

    assert client.delete(f"/api/organizations/{org_id}").status_code == 204
    assert client.get(f"/api/organizations/{org_id}").status_code == 404


def test_a_name_is_required(client, api):
    for body in [{}, {"name": ""}, {"name": "   "}, {"name": None}]:
        response = client.post("/api/organizations", json=body)
        assert response.status_code == 422
        assert response.json()["errors"] == {"name": "Enter a name"}
    org = api.org()
    response = client.patch(f"/api/organizations/{org['id']}", json={"name": " "})
    assert response.status_code == 422 and response.json()["errors"]["name"] == "Enter a name"


def test_a_name_has_at_most_200_characters(client):
    response = client.post("/api/organizations", json={"name": "x" * 201})
    assert response.status_code == 422
    assert "200" in response.json()["errors"]["name"]
    assert client.post("/api/organizations", json={"name": "x" * 200}).status_code == 201


def test_names_are_trimmed(api):
    assert api.org("  Harbour Logistics  ")["name"] == "Harbour Logistics"


def test_the_list_counts_contacts_open_deals_and_open_value(api):
    harbour = api.org("Harbour Logistics")
    kestrel = api.org("Kestrel Pharmacies")
    api.org("Empty Co")
    for i in range(3):
        api.contact(f"Harbour person {i}", organization_id=harbour["id"])
    api.contact("Kestrel person", organization_id=kestrel["id"])
    api.contact("Freelancer")
    api.deal(harbour["id"], name="Open 1", value_cents=1_000_000)
    api.deal(harbour["id"], name="Open 2", value_cents=2_500_000, stage="negotiation")
    api.deal(harbour["id"], name="Won", value_cents=9_900_000, stage="won")
    api.deal(harbour["id"], name="Lost", value_cents=7_700_000, stage="lost")
    api.deal(kestrel["id"], name="Kestrel open", value_cents=500_000)

    rows = {o["name"]: o for o in api.get("/organizations")}
    assert list(rows) == ["Empty Co", "Harbour Logistics", "Kestrel Pharmacies"]
    assert (
        rows["Harbour Logistics"]["contact_count"],
        rows["Harbour Logistics"]["open_deal_count"],
    ) == (3, 2)
    assert rows["Harbour Logistics"]["open_value_cents"] == 3_500_000
    assert (
        rows["Kestrel Pharmacies"]["contact_count"],
        rows["Kestrel Pharmacies"]["open_value_cents"],
    ) == (1, 500_000)
    assert (
        rows["Empty Co"]["contact_count"],
        rows["Empty Co"]["open_deal_count"],
        rows["Empty Co"]["open_value_cents"],
    ) == (0, 0, 0)


def test_one_organization_lists_its_contacts_and_deals_with_its_figures(api):
    org = api.org()
    api.contact("Sam Adeyemi", organization_id=org["id"])
    api.deal(org["id"], name="Open", value_cents=4_000_000, stage="proposal")
    api.deal(org["id"], name="Won", value_cents=1_000_000, stage="won")
    detail = api.get(f"/organizations/{org['id']}")
    assert [c["name"] for c in detail["contacts"]] == ["Sam Adeyemi"]
    assert [d["name"] for d in detail["deals"]] == ["Open", "Won"]
    assert detail["open_value_cents"] == 4_000_000
    assert detail["expected_revenue_cents"] == 2_000_000


def test_industries_in_use_are_suggested(api):
    api.org("A", industry="Retail")
    api.org("B", industry="Logistics")
    api.org("C", industry="Retail")
    api.org("D")
    assert api.get("/organizations/industries") == ["Logistics", "Retail"]


def test_missing_organization(client):
    assert client.get("/api/organizations/999").status_code == 404
    assert client.patch("/api/organizations/999", json={"name": "X"}).status_code == 404
