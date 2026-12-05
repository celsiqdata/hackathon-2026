import json
import sqlite3
from pathlib import Path
from typing import Any


class AlertStore:
    def __init__(self, database_path: str | Path):
        self.database_path = Path(database_path)
        self.database_path.parent.mkdir(parents=True, exist_ok=True)
        self.initialize()

    def connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.database_path)
        connection.row_factory = sqlite3.Row
        return connection

    def initialize(self) -> None:
        with self.connect() as connection:
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS emergency_alerts (
                    id TEXT PRIMARY KEY,
                    client_file_number TEXT NOT NULL,
                    trigger_method TEXT NOT NULL,
                    victim_status TEXT NOT NULL,
                    triggered_at TEXT NOT NULL,
                    latitude REAL,
                    longitude REAL,
                    fallback_location TEXT,
                    status TEXT NOT NULL,
                    dispatches_json TEXT NOT NULL
                )
                """
            )

    def create_alert(self, alert: dict[str, Any], dispatches: list[dict[str, Any]]) -> None:
        with self.connect() as connection:
            connection.execute(
                """
                INSERT INTO emergency_alerts (
                    id, client_file_number, trigger_method, victim_status,
                    triggered_at, latitude, longitude, fallback_location,
                    status, dispatches_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    alert["id"],
                    alert["client_file_number"],
                    alert["trigger_method"],
                    alert["victim_status"],
                    alert["triggered_at"],
                    alert["latitude"],
                    alert["longitude"],
                    alert["fallback_location"],
                    alert["status"],
                    json.dumps(dispatches),
                ),
            )

    def list_alerts(self) -> list[dict[str, Any]]:
        with self.connect() as connection:
            rows = connection.execute(
                "SELECT * FROM emergency_alerts ORDER BY triggered_at DESC"
            ).fetchall()
        return [self._as_dict(row) for row in rows]

    def get_alert(self, alert_id: str) -> dict[str, Any] | None:
        with self.connect() as connection:
            row = connection.execute(
                "SELECT * FROM emergency_alerts WHERE id = ?", (alert_id,)
            ).fetchone()
        return self._as_dict(row) if row else None

    def update_status(self, alert_id: str, status: str) -> dict[str, Any] | None:
        with self.connect() as connection:
            result = connection.execute(
                "UPDATE emergency_alerts SET status = ? WHERE id = ?",
                (status, alert_id),
            )
            if result.rowcount == 0:
                return None
            row = connection.execute(
                "SELECT * FROM emergency_alerts WHERE id = ?", (alert_id,)
            ).fetchone()
        return self._as_dict(row)

    @staticmethod
    def _as_dict(row: sqlite3.Row) -> dict[str, Any]:
        alert = dict(row)
        alert["dispatches"] = json.loads(alert.pop("dispatches_json"))
        return alert