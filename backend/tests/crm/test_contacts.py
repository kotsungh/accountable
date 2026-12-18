import pytest


def test_add_read_edit_and_delete(api, client):
    org = api.org()
    created = api.contact(
        "Maria Lopez",
        email="maria@harbourlogistics.example",
        phone="+1 555 0100",
        job_title="Operations director",
        notes="Prefers calls",
        organization_id=org["id"],
    )
    assert created["organization_name"] == "Harbour Logistics"
    assert created["deals"] == []
    contact_id = created["id"]

    read = api.get(f"/contacts/{contact_id}")
    assert (read["email"], read["phone"], read["job_title"]) == (
        "maria@harbourlogistics.example",
        "+1 555 0100",
        "Operations director",
    )

    edited = api.ok(
        client.patch(
            f"/api/contacts/{contact_id}", json={"job_title": "COO", "organization_id": None}
        )
    )
    assert edited["job_title"] == "COO"
    assert edited["organization_id"] is None and edited["organization_name"] is None
    assert edited["email"] == "maria@harbourlogistics.example"

    assert client.delete(f"/api/contacts/{contact_id}").status_code == 204
    assert client.get(f"/api/contacts/{contact_id}").status_code == 404


def test_the_organization_is_optional(api):
    contact = api.contact("Hannah Whitfield")
    assert contact["organization_id"] is None
    assert [c["name"] for c in api.get("/contacts")] == ["Hannah Whitfield"]


def test_an_organization_that_doesnt_exist_is_refused(client):
    response = client.post("/api/contacts", json={"name": "Ghost", "organization_id": 999})
    assert response.status_code == 422
    assert "organization_id" in response.json()["errors"]


def test_a_name_is_required(client):
    response = client.post("/api/contacts", json={"email": "a@b.example"})
    assert response.status_code == 422
    assert response.json()["errors"] == {"name": "Enter a name"}


@pytest.mark.parametrize("email", ["not-an-email", "a@b", "a b@c.example", "@c.example"])
def test_emails_are_checked(client, email):
    response = client.post("/api/contacts", json={"name": "X", "email": email})
    assert response.status_code == 422
    assert (
        response.json()["errors"]["email"] == "Enter an email address, such as name@company.example"
    )


def test_a_blank_email_is_empty(api):
    assert api.contact("X", email="  ")["email"] is None


def test_the_status_starts_as_lead_and_is_one_of_three(api, client):
    assert api.contact("New person")["status"] == "lead"
    for status in ["lead", "qualified", "customer"]:
        assert api.contact(f"A {status}", status=status)["status"] == status
    response = client.post("/api/contacts", json={"name": "X", "status": "vip"})
    assert response.status_code == 422
    assert response.json()["errors"]["status"] == "Choose a status: lead, qualified or customer"
    contact = api.contact("Y")
    response = client.patch(f"/api/contacts/{contact['id']}", json={"status": None})
    assert response.status_code == 422


def test_changing_a_status_by_hand_writes_no_entry(api, client):
    contact = api.contact()
    api.ok(client.patch(f"/api/contacts/{contact['id']}", json={"status": "customer"}))
    assert api.timeline("contacts", contact["id"]) == []


def test_the_list_names_each_organization(api):
    org = api.org("Kestrel Pharmacies")
    api.contact("Aisha Karim", organization_id=org["id"])
    api.contact("Freelancer")
    rows = {c["name"]: c for c in api.get("/contacts")}
    assert rows["Aisha Karim"]["organization_name"] == "Kestrel Pharmacies"
    assert rows["Freelancer"]["organization_name"] is None


def test_a_contact_page_lists_the_deals_where_they_are_the_main_contact(api):
    org = api.org()
    maria = api.contact(organization_id=org["id"])
    api.deal(org["id"], name="Hers", contact_id=maria["id"])
    api.deal(org["id"], name="Not hers")
    assert [d["name"] for d in api.get(f"/contacts/{maria['id']}")["deals"]] == ["Hers"]
