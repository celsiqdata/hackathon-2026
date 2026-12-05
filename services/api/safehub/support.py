import math
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any


DEMO_ORIGIN = (-26.2678, 27.8585)


def distance_km(origin: tuple[float, float], destination: tuple[float, float]) -> float:
    earth_radius_km = 6371
    origin_latitude, origin_longitude = map(math.radians, origin)
    destination_latitude, destination_longitude = map(math.radians, destination)
    latitude_delta = destination_latitude - origin_latitude
    longitude_delta = destination_longitude - origin_longitude
    haversine = (
        math.sin(latitude_delta / 2) ** 2
        + math.cos(origin_latitude)
        * math.cos(destination_latitude)
        * math.sin(longitude_delta / 2) ** 2
    )
    return 2 * earth_radius_km * math.asin(math.sqrt(haversine))


class SupportStore:
    def __init__(self, database_path: str | Path):
        self.database_path = Path(database_path)
        self.database_path.parent.mkdir(parents=True, exist_ok=True)
        self.initialize()

    def connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(self.database_path, timeout=5)
        connection.row_factory = sqlite3.Row
        return connection

    def initialize(self) -> None:
        with self.connect() as connection:
            connection.executescript(
                """
                CREATE TABLE IF NOT EXISTS support_statements (
                    id TEXT PRIMARY KEY,
                    client_file_number TEXT NOT NULL,
                    responder_name TEXT NOT NULL,
                    incident_summary TEXT NOT NULL,
                    needs_safe_shelter INTEGER NOT NULL,
                    needs_counseling INTEGER NOT NULL,
                    legal_aid INTEGER NOT NULL,
                    medical_followup INTEGER NOT NULL,
                    latitude REAL,
                    longitude REAL,
                    fallback_location TEXT,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS safe_houses (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    latitude REAL NOT NULL,
                    longitude REAL NOT NULL,
                    verified INTEGER NOT NULL,
                    available_beds INTEGER NOT NULL CHECK (available_beds >= 0)
                );
                CREATE TABLE IF NOT EXISTS counseling_slots (
                    id TEXT PRIMARY KEY,
                    provider_name TEXT NOT NULL,
                    latitude REAL NOT NULL,
                    longitude REAL NOT NULL,
                    starts_at TEXT NOT NULL,
                    status TEXT NOT NULL CHECK (status IN ('open', 'booked')),
                    client_file_number TEXT
                );
                CREATE TABLE IF NOT EXISTS support_referrals (
                    id TEXT PRIMARY KEY,
                    statement_id TEXT NOT NULL,
                    client_file_number TEXT NOT NULL,
                    need_type TEXT NOT NULL,
                    provider_id TEXT,
                    provider_name TEXT,
                    outcome TEXT NOT NULL,
                    notification_status TEXT NOT NULL,
                    notification_message TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (statement_id) REFERENCES support_statements(id)
                );
                """
            )
            referral_columns = {
                row["name"]
                for row in connection.execute("PRAGMA table_info(support_referrals)")
            }
            if "notification_message" not in referral_columns:
                connection.execute(
                    "ALTER TABLE support_referrals ADD COLUMN "
                    "notification_message TEXT NOT NULL DEFAULT ''"
                )
            self._seed_demo_resources(connection)

    @staticmethod
    def _seed_demo_resources(connection: sqlite3.Connection) -> None:
        connection.executemany(
            """
            INSERT OR IGNORE INTO safe_houses
                (id, name, latitude, longitude, verified, available_beds)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            [
                ("shelter-demo-01", "Demo Safe House North", -26.245, 27.875, 1, 2),
                ("shelter-demo-02", "Demo Safe House South", -26.289, 27.842, 1, 1),
                ("shelter-demo-03", "Unverified Demo House", -26.261, 27.861, 0, 4),
            ],
        )
        start = datetime.now(timezone.utc).replace(second=0, microsecond=0)
        connection.executemany(
            """
            INSERT OR IGNORE INTO counseling_slots
                (id, provider_name, latitude, longitude, starts_at, status)
            VALUES (?, ?, ?, ?, ?, 'open')
            """,
            [
                (
                    "counseling-demo-01",
                    "Demo Counseling Centre North",
                    -26.244,
                    27.873,
                    (start + timedelta(days=1)).isoformat(),
                ),
                (
                    "counseling-demo-02",
                    "Demo Counseling Centre South",
                    -26.291,
                    27.844,
                    (start + timedelta(days=2)).isoformat(),
                ),
                (
                    "counseling-demo-03",
                    "Demo Counseling Centre Central",
                    -26.266,
                    27.859,
                    (start + timedelta(days=3)).isoformat(),
                ),
            ],
        )

    def list_safe_houses(self) -> list[dict[str, Any]]:
        with self.connect() as connection:
            rows = connection.execute(
                "SELECT * FROM safe_houses ORDER BY name"
            ).fetchall()
        return [dict(row) for row in rows]

    def set_available_beds(self, shelter_id: str, available_beds: int) -> dict[str, Any] | None:
        with self.connect() as connection:
            result = connection.execute(
                "UPDATE safe_houses SET available_beds = ? WHERE id = ?",
                (available_beds, shelter_id),
            )
            if result.rowcount == 0:
                return None
            row = connection.execute(
                "SELECT * FROM safe_houses WHERE id = ?", (shelter_id,)
            ).fetchone()
        return dict(row)

    def list_counseling_slots(self) -> list[dict[str, Any]]:
        with self.connect() as connection:
            rows = connection.execute(
                """
                SELECT id, provider_name, latitude, longitude, starts_at, status
                FROM counseling_slots
                ORDER BY starts_at
                """
            ).fetchall()
        return [dict(row) for row in rows]

    def create_statement(
        self, client_file_number: str, statement: dict[str, Any]
    ) -> dict[str, Any]:
        statement_id = str(uuid.uuid4())
        created_at = datetime.now(timezone.utc).isoformat()
        needs = {
            "needs_safe_shelter": statement["needs_safe_shelter"],
            "needs_counseling": statement["needs_counseling"],
            "legal_aid": statement["legal_aid"],
            "medical_followup": statement["medical_followup"],
        }
        origin = None
        if statement["latitude"] is not None:
            origin = (statement["latitude"], statement["longitude"])

        outcomes: dict[str, dict[str, Any]] = {}
        referral_records: list[dict[str, Any]] = []
        with self.connect() as connection:
            connection.execute("BEGIN IMMEDIATE")
            connection.execute(
                """
                INSERT INTO support_statements (
                    id, client_file_number, responder_name, incident_summary,
                    needs_safe_shelter, needs_counseling, legal_aid,
                    medical_followup, latitude, longitude, fallback_location,
                    created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    statement_id,
                    client_file_number,
                    statement["responder_name"],
                    statement["incident_summary"],
                    int(needs["needs_safe_shelter"]),
                    int(needs["needs_counseling"]),
                    int(needs["legal_aid"]),
                    int(needs["medical_followup"]),
                    statement["latitude"],
                    statement["longitude"],
                    statement["fallback_location"],
                    created_at,
                ),
            )

            if needs["needs_safe_shelter"]:
                outcomes["safe_shelter"] = self._reserve_shelter(
                    connection, statement_id, client_file_number, origin, created_at
                )
                if outcomes["safe_shelter"].get("referral"):
                    referral_records.append(outcomes["safe_shelter"]["referral"])
            else:
                outcomes["safe_shelter"] = {"status": "not_requested"}

            if needs["needs_counseling"]:
                outcomes["counseling"] = self._book_counseling(
                    connection, statement_id, client_file_number, origin, created_at
                )
                if outcomes["counseling"].get("referral"):
                    referral_records.append(outcomes["counseling"]["referral"])
            else:
                outcomes["counseling"] = {"status": "not_requested"}

            additional_flags = [
                flag for flag in ("legal_aid", "medical_followup") if needs[flag]
            ]
            outcomes["additional_support"] = {
                "status": "recorded" if additional_flags else "not_requested",
                "flags": additional_flags,
            }

        return {
            "id": statement_id,
            "client_file_number": client_file_number,
            "responder_name": statement["responder_name"],
            "incident_summary": statement["incident_summary"],
            "needs": needs,
            "created_at": created_at,
            "outcomes": outcomes,
            "referrals": referral_records,
        }

    @staticmethod
    def _reserve_shelter(
        connection: sqlite3.Connection,
        statement_id: str,
        client_file_number: str,
        origin: tuple[float, float] | None,
        created_at: str,
    ) -> dict[str, Any]:
        existing = connection.execute(
            """
            SELECT r.provider_id, h.name
            FROM support_referrals AS r
            LEFT JOIN safe_houses AS h ON h.id = r.provider_id
            WHERE r.client_file_number = ? AND r.need_type = 'safe_shelter'
                AND r.outcome = 'reserved'
            ORDER BY r.created_at DESC LIMIT 1
            """,
            (client_file_number,),
        ).fetchone()
        if existing:
            return {
                "status": "reserved",
                "already_reserved": True,
                "provider": {"id": existing["provider_id"], "name": existing["name"]},
            }
        if origin is None:
            return {"status": "location_required"}
        candidates = connection.execute(
            """
            SELECT * FROM safe_houses
            WHERE verified = 1 AND available_beds > 0
            """
        ).fetchall()
        ordered = sorted(
            candidates,
            key=lambda row: distance_km(
                origin, (row["latitude"], row["longitude"])
            ),
        )
        for shelter in ordered:
            result = connection.execute(
                """
                UPDATE safe_houses SET available_beds = available_beds - 1
                WHERE id = ? AND verified = 1 AND available_beds > 0
                """,
                (shelter["id"],),
            )
            if result.rowcount != 1:
                continue
            referral = SupportStore._create_referral(
                connection,
                statement_id,
                client_file_number,
                "safe_shelter",
                shelter["id"],
                shelter["name"],
                "reserved",
                created_at,
            )
            provider = dict(shelter)
            provider["available_beds"] -= 1
            return {"status": "reserved", "provider": provider, "referral": referral}
        return {"status": "no_match"}

    @staticmethod
    def _book_counseling(
        connection: sqlite3.Connection,
        statement_id: str,
        client_file_number: str,
        origin: tuple[float, float] | None,
        created_at: str,
    ) -> dict[str, Any]:
        existing = connection.execute(
            """
            SELECT r.provider_id, s.provider_name, s.starts_at
            FROM support_referrals AS r
            LEFT JOIN counseling_slots AS s ON s.id = r.provider_id
            WHERE r.client_file_number = ? AND r.need_type = 'counseling'
                AND r.outcome = 'booked'
            ORDER BY r.created_at DESC LIMIT 1
            """,
            (client_file_number,),
        ).fetchone()
        if existing:
            return {
                "status": "booked",
                "already_booked": True,
                "slot": {
                    "id": existing["provider_id"],
                    "provider_name": existing["provider_name"],
                    "starts_at": existing["starts_at"],
                    "status": "booked",
                },
            }
        if origin is None:
            return {"status": "location_required"}
        candidates = connection.execute(
            "SELECT * FROM counseling_slots WHERE status = 'open'"
        ).fetchall()
        ordered = sorted(
            candidates,
            key=lambda row: (
                distance_km(origin, (row["latitude"], row["longitude"])),
                row["starts_at"],
            ),
        )
        for slot in ordered:
            result = connection.execute(
                """
                UPDATE counseling_slots
                SET status = 'booked', client_file_number = ?
                WHERE id = ? AND status = 'open'
                """,
                (client_file_number, slot["id"]),
            )
            if result.rowcount != 1:
                continue
            referral = SupportStore._create_referral(
                connection,
                statement_id,
                client_file_number,
                "counseling",
                slot["id"],
                slot["provider_name"],
                "booked",
                created_at,
            )
            booked_slot = dict(slot)
            booked_slot["status"] = "booked"
            return {"status": "booked", "slot": booked_slot, "referral": referral}
        return {"status": "no_match"}

    @staticmethod
    def _create_referral(
        connection: sqlite3.Connection,
        statement_id: str,
        client_file_number: str,
        need_type: str,
        provider_id: str,
        provider_name: str,
        outcome: str,
        created_at: str,
    ) -> dict[str, Any]:
        notice_type = {
            "safe_shelter": "Placement request",
            "counseling": "Counseling referral",
        }.get(need_type, "Support referral")
        notification_message = (
            f"SIMULATION ONLY | {notice_type} | Client File {client_file_number} | "
            f"Provider {provider_name} | Outcome {outcome}"
        )
        referral = {
            "id": str(uuid.uuid4()),
            "statement_id": statement_id,
            "client_file_number": client_file_number,
            "need_type": need_type,
            "provider_id": provider_id,
            "provider_name": provider_name,
            "outcome": outcome,
            "notification_status": "simulated",
            "notification_message": notification_message,
            "created_at": created_at,
        }
        connection.execute(
            """
            INSERT INTO support_referrals (
                id, statement_id, client_file_number, need_type, provider_id,
                provider_name, outcome, notification_status,
                notification_message, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            tuple(referral.values()),
        )
        return referral

    def list_referrals(self, client_file_number: str) -> list[dict[str, Any]]:
        with self.connect() as connection:
            rows = connection.execute(
                """
                SELECT * FROM support_referrals
                WHERE client_file_number = ? ORDER BY created_at DESC
                """,
                (client_file_number,),
            ).fetchall()
        return [dict(row) for row in rows]