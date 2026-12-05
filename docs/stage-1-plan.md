# Stage 1 Implementation Plan

**Status:** DOCUMENTATION BASELINE COMPLETE; STAGE 2 IN PROGRESS

## Objective

Establish the repository baseline, then build the SOS alert path as the first small, testable application slice.

## Deliverables

1. Document component boundaries, team ownership, API boundaries, privacy rules, and local setup.
2. Add an executable documentation requirements check.
3. Implement an SOS API with persistent local alerts and mock-only dispatch receipts.
4. Add a browser trigger prototype and responder alert feed.
5. Add focused API tests for alert creation, fallback location, dispatch, and status updates.
6. Add the Expo/React Native survivor client using the same API contract, Expo Location, and Accelerometer.

## Acceptance Checks

- The README names the React Native/Expo/TypeScript, FastAPI/Python and PostgreSQL stack.
- The README records Thapelo, Boitumelo and Sonwabiso responsibilities.
- The README records all eight stages and Stage 1 status.
- The README explains that normal applications cannot assume power-button interception.
- The README requires synthetic test data and prohibits real emergency recipients.
- The architecture document defines frontend, backend and database boundaries.
- The API contract document records initial endpoint, authentication and privacy principles.
- Documentation requirements and SOS API tests execute successfully.
- Another team member reviews and approves the branch before Stage 1 is marked COMPLETE.
- The native app compiles and can create/read alerts against the local FastAPI backend.

## Planned Tests

Run the Python standard-library test suite:

```sh
python3 -m unittest discover -s tests -v
```

The tests use synthetic Client File Numbers and do not process real personal data.

## Test Evidence

- Executed: 5 December 2026
- Command: `python3 -m unittest discover -s tests -v`
- Result: 8 tests executed, 8 passed, 0 failed
- Completion blocker: named team reviewer approval is pending

## Explicit Out of Scope

- Native app store deployment and release builds
- PostgreSQL schema or migrations
- Authentication and production authorization
- Live integrations or dispatch to real emergency recipients
- Marking Stage 1 complete before team review
