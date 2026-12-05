# 07 — Dispatch and event engine

**Objective:** Assign routes atomically, enforce shipment transitions, detect late deliveries, process notifications with safe retries and idempotency.

**Implementation:** `POST /api/v1/routes/dispatch` locks vehicle, driver and ordered shipment rows before writing route stops, assignments, history and outbox jobs. Shipment events reject illegal transitions, retain late events without regressing current state and use event IDs as idempotency keys. `services/api/src/worker.ts` polls a PostgreSQL outbox with `SKIP LOCKED`, retries with backoff, recovers expired claims, dead-letters after five attempts and scans overdue shipments.

**Run/check:** Start API and worker with `docker compose up --build`; inspect `outbox_jobs` in PostgreSQL.

**Acceptance/evidence:** Add PostgreSQL tests for concurrent assignment, worker crash/restart, duplicate notifications and dead-letter recovery. The local notification provider only logs a simulation.
