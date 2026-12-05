# Moya Architecture and Workflow

## Runtime Boundaries

### Browser Prototype Client

- `services/api/static` contains the low-data, responsive HTML/CSS/JavaScript demo.
- Supports simulated triple press (three quick taps or `P` key presses), optional `DeviceMotionEvent` shake, demo PIN, and a neutral quick-exit view.
- Requests browser geolocation when available and sends a fallback location otherwise.
- No client-side identity or alert history is persisted.

### React Native / Expo Client

- `apps/survivor-mobile` contains the Expo/TypeScript survivor client, including check-in, SOS triggers, alert status, and a native decoy quick-exit view.
- Uses Expo Location and Accelerometer APIs; calls the same `/api/v1/emergency-alerts` endpoints as the browser client.
- Must not claim direct power-button interception. iOS and Android typically restrict ordinary apps from capturing power-button presses.
- Calls the FastAPI Backend through versioned HTTPS APIs in production. Offline queueing remains future work.

### FastAPI Backend

- `services/api/safehub` owns request validation, alert persistence, and dispatch orchestration.
- Current SOS slice exposes a responder feed and status update route.
- Dispatch adapters currently produce mock-only receipts for Neighborhood Watch/WhatsApp, SAPS, and Medics.
- Next workflow adds statement ingestion, needs triage, shelter bed matching, and counseling slot booking.

### Local SQLite and Production PostgreSQL

- SQLite is the no-setup local demo store for alerts.
- PostgreSQL is the planned shared production database for unique Client File Numbers, organizations, roles, reservations, referrals, and audit records.
- Bed and appointment claims must be transactional; enforce capacity and slot uniqueness in the database, not only in UI logic.

## SOS Workflow

1. A prototype trigger requests location. If unavailable, it uses the demo fallback string.
2. The browser posts the Client File Number, trigger method, victim status, timestamp, and location to `POST /api/v1/emergency-alerts`.
3. The backend persists the alert and creates three mock dispatch receipts.
4. The responder feed reads alerts and can update their status.

All three dispatch receipts are explicitly marked `simulated`; no external recipient is contacted.

## Support Workflow Prototype

1. An authorized responder posts an incident statement linked to a persistent Client File Number and structured needs flags.
2. `needs_safe_shelter` starts a verified nearby shelter search. A transaction reserves a bed only if capacity remains, then records a referral notification.
3. `needs_counseling` finds open provider slots, books the nearest available slot transactionally, and records the referral notification.
4. No match is returned as an explicit outcome; the workflow must never imply placement or booking before reservation succeeds.

## Privacy and Safety Principles

- Use synthetic data only in the demo; never add real emergency recipients or survivor details to fixtures.
- Minimize personal data, separate identity from case identifiers, and bind access to consent, purpose, and role.
- Use HTTPS in deployment, encrypt sensitive data at rest, limit retention, and audit access without copying sensitive content into logs.
- The quick-exit screen is a visual privacy feature only; it cannot erase server-side records, browser caches, screenshots, or network history.
- This prototype has no authentication and is not approved for real cases or emergency use.

## Stage Boundary

Stage 1 establishes documentation and collaboration conventions. Stage 2 is in progress with the browser and native Expo SOS clients; statement, shelter, and counseling prototype flows are available in the operations console. Every API behavior change should update `docs/api-contract.md` and its focused tests; a team review is required before marking a stage complete.
