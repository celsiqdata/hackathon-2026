import asyncio

from httpx import ASGITransport, AsyncClient

from services.api.safehub.main import create_app


def request(app, method, path, **kwargs):
    async def send_request():
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            return await client.request(method, path, **kwargs)

    return asyncio.run(send_request())


def test_sos_alert_persists_and_fans_out_to_mock_dispatches(tmp_path):
    app = create_app(tmp_path / "alerts.db")
    response = request(
        app,
        "POST",
        "/api/v1/emergency-alerts",
        json={
            "client_file_number": "SA-DEMO-1042",
            "trigger_method": "triple_press",
            "victim_status": "needs_help",
            "fallback_location": "Soweto demo location",
        },
    )

    assert response.status_code == 201
    alert = response.json()
    assert alert["trigger_method"] == "triple_press"
    assert alert["fallback_location"] == "Soweto demo location"
    assert len(alert["dispatches"]) == 3
    assert {item["destination"] for item in alert["dispatches"]} == {
        "neighborhood_watch",
        "saps",
        "medics",
    }
    assert all(item["delivery_status"] == "simulated" for item in alert["dispatches"])
    assert all("SA-DEMO-1042" in item["message"] for item in alert["dispatches"])

    feed = request(app, "GET", "/api/v1/emergency-alerts")
    assert feed.status_code == 200
    assert feed.json()[0]["id"] == alert["id"]


def test_sos_alert_requires_coordinates_or_fallback_location(tmp_path):
    app = create_app(tmp_path / "alerts.db")
    response = request(
        app,
        "POST",
        "/api/v1/emergency-alerts",
        json={
            "client_file_number": "SA-DEMO-1042",
            "trigger_method": "shake",
        },
    )

    assert response.status_code == 422


def test_responder_can_update_alert_status(tmp_path):
    app = create_app(tmp_path / "alerts.db")
    created = request(
        app,
        "POST",
        "/api/v1/emergency-alerts",
        json={
            "client_file_number": "SA-DEMO-1042",
            "trigger_method": "manual_demo",
            "fallback_location": "Demo location",
        },
    ).json()

    response = request(
        app,
        "PATCH",
        f"/api/v1/emergency-alerts/{created['id']}",
        json={"status": "acknowledged"},
    )

    assert response.status_code == 200
    assert response.json()["status"] == "acknowledged"