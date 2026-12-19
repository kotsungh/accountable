import pytest

PAGE = "<!doctype html><title>Accountable</title>"


@pytest.fixture
def built(tmp_path, monkeypatch):
    """A built frontend, as `npm run build` leaves it."""
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text(PAGE)
    (dist / "assets" / "app.js").write_text("console.log('app')")
    (tmp_path / "secret.txt").write_text("not for the web")
    monkeypatch.setenv("ACCOUNTABLE_FRONTEND_DIST", str(dist))
    return dist


@pytest.mark.parametrize("address", ["/", "/deals/12", "/organizations", "/no/such/page"])
def test_any_address_outside_api_gets_the_page_without_signing_in(built, signed_out, address):
    response = signed_out.get(address)
    assert response.status_code == 200
    assert response.text == PAGE
    assert response.headers["cache-control"] == "no-cache"


def test_built_files_are_served_as_they_are(built, signed_out):
    response = signed_out.get("/assets/app.js")
    assert response.status_code == 200
    assert "console.log" in response.text


def test_nothing_outside_the_build_is_served(built, signed_out):
    assert signed_out.get("/..%2Fsecret.txt").text == PAGE
    assert signed_out.get("/assets/..%2F..%2Fsecret.txt").text == PAGE


def test_an_api_address_never_gets_the_page(built, client, signed_out):
    assert signed_out.get("/api/deals/12").status_code == 401
    assert client.get("/api/no-such-thing").status_code == 404


def test_without_a_build_it_says_how_to_make_one(signed_out):
    response = signed_out.get("/")
    assert response.status_code == 404
    assert "npm run build" in response.json()["detail"]
