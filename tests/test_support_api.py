from tests.test_sos_api import request
from services.api.safehub.main import create_app


def test_statement_reserves_nearest_verified_bed_and_books_nearest_slot(tmp_path):
    app = create_app(tmp_path / "support.db")
    response = request(
        app,
        "POST",
        "/api/v1/client-files/SA-DEMO-1042/statements",
        json={
            "responder_name": "Demo responder",
            "incident_summary": "Synthetic incident summary",
            "needs_safe_shelter": True,
            "needs_counseling": True,
            "legal_aid": True,
            "latitude": -26.2678,
            "longitude": 27.8585,
            "fallback_location": "Soweto demo location",
        },
    )

    assert response.status_code == 201
    result = response.json()
    assert result["client_file_number"] == "SA-DEMO-1042"
    assert result["needs"]["needs_safe_shelter"] is True
    assert result["outcomes"]["safe_shelter"]["status"] == "reserved"
    assert result["outcomes"]["safe_shelter"]["provider"]["id"] == "shelter-demo-02"
    assert result["outcomes"]["safe_shelter"]["provider"]["available_beds"] == 0
    assert result["outcomes"]["counseling"]["status"] == "booked"
    assert result["outcomes"]["counseling"]["slot"]["id"] == "counseling-demo-03"
    assert result["outcomes"]["additional_support"]["flags"] == ["legal_aid"]
    assert all(item["notification_status"] == "simulated" for item in result["referrals"])
    assert all("SIMULATION ONLY" in item["notification_message"] for item in result["referrals"])
    assert all("SA-DEMO-1042" in item["notification_message"] for item in result["referrals"])

    referrals = request(
        app, "GET", "/api/v1/client-files/SA-DEMO-1042/referrals"
    )
    assert {item["need_type"] for item in referrals.json()} == {
        "safe_shelter",
        "counseling",
    }

    repeated = request(
        app,
        "POST",
        "/api/v1/client-files/SA-DEMO-1042/statements",
        json={
            "incident_summary": "Repeated synthetic statement",
            "needs_safe_shelter": True,
            "needs_counseling": True,
            "latitude": -26.2678,
            "longitude": 27.8585,
        },
    )
    assert repeated.json()["outcomes"]["safe_shelter"]["already_reserved"] is True
    assert repeated.json()["outcomes"]["counseling"]["already_booked"] is True
    assert len(request(app, "GET", "/api/v1/client-files/SA-DEMO-1042/referrals").json()) == 2


def test_needs_with_no_coordinates_require_location_without_claiming_resources(tmp_path):
    app = create_app(tmp_path / "support.db")
    response = request(
        app,
        "POST",
        "/api/v1/client-files/SA-DEMO-2048/statements",
        json={
            "incident_summary": "Synthetic statement",
            "needs_safe_shelter": True,
        },
    )

    assert response.status_code == 201
    assert response.json()["outcomes"]["safe_shelter"]["status"] == "location_required"
    assert response.json()["referrals"] == []


def test_shelter_capacity_manager_updates_live_bed_count(tmp_path):
    app = create_app(tmp_path / "support.db")
    response = request(
        app,
        "PATCH",
        "/api/v1/resources/shelters/shelter-demo-01/availability",
        json={"available_beds": 5},
    )

    assert response.status_code == 200
    assert response.json()["available_beds"] == 5

    invalid = request(
        app,
        "PATCH",
        "/api/v1/resources/shelters/shelter-demo-01/availability",
        json={"available_beds": -1},
    )
    assert invalid.status_code == 422


def test_shelter_need_returns_no_match_when_verified_capacity_is_empty(tmp_path):
    app = create_app(tmp_path / "support.db")
    for shelter_id in ("shelter-demo-01", "shelter-demo-02"):
        request(
            app,
            "PATCH",
            f"/api/v1/resources/shelters/{shelter_id}/availability",
            json={"available_beds": 0},
        )

    response = request(
        app,
        "POST",
        "/api/v1/client-files/SA-DEMO-3049/statements",
        json={
            "incident_summary": "Synthetic statement without available beds",
            "needs_safe_shelter": True,
            "latitude": -26.2678,
            "longitude": 27.8585,
        },
    )

    assert response.status_code == 201
    assert response.json()["outcomes"]["safe_shelter"]["status"] == "no_match"
    assert response.json()["referrals"] == []