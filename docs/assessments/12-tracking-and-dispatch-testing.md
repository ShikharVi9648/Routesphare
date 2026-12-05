# 12 — Tracking and dispatch testing

**Objective:** Exercise duplicate and late GPS events, invalid coordinates, concurrent dispatch, route capacity, transitions and notification retry behavior.

**Implementation:** `services/tracking/tests/test_tracking.py`, `services/optimizer/test_route_optimizer.py`, and `services/api/src/*.test.ts` cover the implemented boundaries and mock adapters.

**Run/check:** `npm test --prefix services/api`; `python -m pytest services/optimizer services/tracking/tests`.

**Acceptance/evidence:** Six API tests and seven Python tests pass. PostgreSQL contention tests, browser tests, outbox retry/recovery assertions and captured CI result remain.
