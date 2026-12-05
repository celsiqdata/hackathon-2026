import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .database import AlertStore
from .dispatch import build_mock_dispatches
from .support import SupportStore


class AlertRequest(BaseModel):
    client_file_number: str = Field(min_length=3, max_length=40)
    trigger_method: Literal["triple_press", "shake", "decoy_pin", "manual_demo"]
    victim_status: Literal["needs_help", "unsafe", "unknown"] = "needs_help"
    triggered_at: datetime | None = None
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    fallback_location: str | None = Field(default=None, min_length=2, max_length=200)


class AlertStatusUpdate(BaseModel):
    status: Literal["acknowledged", "responding", "resolved"]


class StatementRequest(BaseModel):
    responder_name: str = Field(default="Demo responder", min_length=2, max_length=80)
    incident_summary: str = Field(min_length=2, max_length=2000)
    needs_safe_shelter: bool = False
    needs_counseling: bool = False
    legal_aid: bool = False
    medical_followup: bool = False
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    fallback_location: str | None = Field(default=None, min_length=2, max_length=200)


class BedAvailabilityUpdate(BaseModel):
    available_beds: int = Field(ge=0, le=500)


def create_app(database_path: str | Path | None = None) -> FastAPI:
    configured_database_path = os.getenv("SAFEHUB_DB_PATH")
    resolved_database_path = database_path or configured_database_path or (
        Path(__file__).resolve().parents[3] / "data" / "safehub.db"
    )
    store = AlertStore(resolved_database_path)
    support_store = SupportStore(resolved_database_path)
    app = FastAPI(title="SafeHub Prototype API", version="0.1.0")
    app.state.alert_store = store
    app.state.support_store = support_store

    static_dir = Path(__file__).resolve().parents[1] / "static"
    app.mount("/static", StaticFiles(directory=static_dir), name="static")

    @app.get("/")
    def home() -> FileResponse:
        return FileResponse(static_dir / "index.html")

    @app.get("/api/v1/health")
    def health() -> dict[str, str]:
        return {"status": "ok", "mode": "simulation_only"}

    @app.post("/api/v1/emergency-alerts", status_code=201)
    def create_emergency_alert(payload: AlertRequest) -> dict:
        if (payload.latitude is None) != (payload.longitude is None):
            raise HTTPException(
                status_code=422,
                detail="latitude and longitude must be provided together",
            )
        if payload.latitude is None and not payload.fallback_location:
            raise HTTPException(
                status_code=422,
                detail="GPS coordinates or a fallback location are required",
            )

        timestamp = payload.triggered_at or datetime.now(timezone.utc)
        if timestamp.tzinfo is None:
            timestamp = timestamp.replace(tzinfo=timezone.utc)
        alert = {
            "id": str(uuid.uuid4()),
            "client_file_number": payload.client_file_number,
            "trigger_method": payload.trigger_method,
            "victim_status": payload.victim_status,
            "triggered_at": timestamp.astimezone(timezone.utc).isoformat(),
            "latitude": payload.latitude,
            "longitude": payload.longitude,
            "fallback_location": payload.fallback_location,
            "status": "active",
        }
        dispatches = build_mock_dispatches(alert)
        store.create_alert(alert, dispatches)
        return {**alert, "dispatches": dispatches}

    @app.get("/api/v1/emergency-alerts")
    def list_emergency_alerts() -> list[dict]:
        return store.list_alerts()

    @app.patch("/api/v1/emergency-alerts/{alert_id}")
    def update_emergency_alert(alert_id: str, payload: AlertStatusUpdate) -> dict:
        alert = store.update_status(alert_id, payload.status)
        if alert is None:
            raise HTTPException(status_code=404, detail="alert not found")
        return alert

    @app.post("/api/v1/client-files/{client_file_number}/statements", status_code=201)
    def create_statement(client_file_number: str, payload: StatementRequest) -> dict:
        if (payload.latitude is None) != (payload.longitude is None):
            raise HTTPException(
                status_code=422,
                detail="latitude and longitude must be provided together",
            )
        return support_store.create_statement(
            client_file_number, payload.model_dump()
        )

    @app.get("/api/v1/resources/shelters")
    def list_shelters() -> list[dict]:
        return support_store.list_safe_houses()

    @app.patch("/api/v1/resources/shelters/{shelter_id}/availability")
    def update_shelter_availability(
        shelter_id: str, payload: BedAvailabilityUpdate
    ) -> dict:
        shelter = support_store.set_available_beds(
            shelter_id, payload.available_beds
        )
        if shelter is None:
            raise HTTPException(status_code=404, detail="shelter not found")
        return shelter

    @app.get("/api/v1/resources/counseling/slots")
    def list_counseling_slots() -> list[dict]:
        return support_store.list_counseling_slots()

    @app.get("/api/v1/client-files/{client_file_number}/referrals")
    def list_client_referrals(client_file_number: str) -> list[dict]:
        return support_store.list_referrals(client_file_number)

    return app


app = create_app()