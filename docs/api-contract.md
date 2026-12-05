# Moya API Contract

Base path: `/api/v1`. Requests and responses use JSON; timestamps are ISO 8601 UTC. Current prototype routes are unauthenticated and must only be used with synthetic data on a trusted local machine. Production routes require HTTPS and role-scoped authorization.

## Implemented Routes

| Method | Path | Request / response |
|---|---|---|
| `GET` | `/health` | Returns `{ "status": "ok", "mode": "simulation_only" }`. |
| `POST` | `/emergency-alerts` | Creates an alert and three mock dispatch receipts; responds `201`. |
| `GET` | `/emergency-alerts` | Returns the persisted responder alert feed. |
| `PATCH` | `/emergency-alerts/{alert_id}` | Updates status to `acknowledged`, `responding`, or `resolved`. |
| `POST` | `/client-files/{client_file_number}/statements` | Saves a statement and attempts matching for flagged needs; responds `201`. |
| `GET` | `/resources/shelters` | Returns demo shelter verification and available bed counts. |
| `PATCH` | `/resources/shelters/{shelter_id}/availability` | Updates demo bed availability; count must be between 0 and 500. |
| `GET` | `/resources/counseling/slots` | Returns demo appointment slots with `open` or `booked` status. |
| `GET` | `/client-files/{client_file_number}/referrals` | Returns matching outcomes linked to the client file. |

Alert creation request:

```json
{
	"client_file_number": "SA-DEMO-1042",
	"trigger_method": "triple_press",
	"victim_status": "needs_help",
	"triggered_at": "2026-12-05T10:30:00Z",
	"latitude": -26.27,
	"longitude": 27.86,
	"fallback_location": "Soweto, Gauteng (demo fallback)"
}
```

`trigger_method` is `triple_press`, `shake`, `decoy_pin`, or `manual_demo`. Latitude and longitude must be supplied together; otherwise `fallback_location` is required. The server normalizes timestamps to UTC and returns an alert ID, active status, and dispatch entries with `delivery_status: "simulated"`. The request must not contain a PIN value or a survivor's name/contact details.

## Planned Routes

- Statement request flags are `needs_safe_shelter`, `needs_counseling`, `legal_aid`, and `medical_followup`; optional coordinates are used to sort matching options by distance.
- Shelter search excludes unverified resources and requires `available_beds > 0`. A successful reservation decrements the count in the same SQLite transaction as the statement/referral write.
- Counseling search includes `open` slots only. A successful booking changes the slot to `booked` in the same transaction.
- Repeated statements for an already-reserved need reuse that referral rather than decrementing capacity or booking a second slot.
- If a flagged need has no coordinates, the outcome is `location_required`; exhausted verified inventory returns `no_match`.
- Successful referrals include a persisted `notification_message` and `notification_status: "simulated"`; messages contain only the synthetic Client File Number, provider, need, and outcome.

The matcher must reserve capacity atomically and return `no_match` if no eligible bed or appointment can be reserved. A notification is not proof of confirmed placement.

## Authorization and Privacy

Production requests will use an `Authorization: Bearer <token>` header with organization and role scopes. Planned roles include survivor, responder, NGO worker, NGO administrator, referral partner, and reporting user. Enforce consent and purpose for location sharing and cross-organization referrals. Do not expose personal details in logs, analytics, mock dispatches, or sector reports.

The current prototype does not implement these controls. Before real use, define stable machine-readable errors, request IDs, retention/deletion rules, access audits, and provider-approved dispatch integrations. Frontend and backend contract changes require coordinated review and focused API tests.
