from typing import Any


DESTINATIONS = (
    ("neighborhood_watch", "Neighborhood Watch / WhatsApp webhook"),
    ("saps", "SAPS dispatch feed"),
    ("medics", "Emergency Medical Services dispatch feed"),
)


def build_mock_dispatches(alert: dict[str, Any]) -> list[dict[str, str]]:
    if alert["latitude"] is not None and alert["longitude"] is not None:
        location = f'{alert["latitude"]:.5f}, {alert["longitude"]:.5f}'
    else:
        location = alert["fallback_location"]

    message = (
        "SIMULATION ONLY | Emergency alert "
        f'{alert["id"]} | Client File {alert["client_file_number"]} | '
        f'Time {alert["triggered_at"]} | Location {location} | '
        f'Status {alert["victim_status"]}'
    )
    return [
        {
            "destination": destination,
            "label": label,
            "delivery_status": "simulated",
            "message": message,
        }
        for destination, label in DESTINATIONS
    ]