# Incident simulation: delayed tracking and notification backlog

Run with synthetic local data only. Capture timestamps, command output, request IDs and before/after metrics in `docs/evidence/incident-01.md` (create that file during the exercise). Do not use real customer location data.

## Scenario

The tracking service becomes unavailable while the API remains healthy. Drivers retry position updates and a worker outage delays notification jobs. The exercise checks graceful errors, idempotency, recovery and a written root-cause analysis.

## Reproduce

1. Start the stack and verify the seeded shipment list and service health.
2. Stop the tracking container with `docker compose stop tracking`.
3. Submit an authorized location request to the API for an assigned shipment. Confirm it returns a safe `503 tracking_unavailable` without exposing a stack trace.
4. Restart tracking with `docker compose start tracking`; wait for its health check.
5. Submit a valid GPS event twice with the same event ID. Confirm the second response reports a duplicate and the latest location remains the newer event when an older event is replayed.
6. Stop the worker, perform a legal shipment status transition, and inspect `outbox_jobs`. Confirm the intent is durable while the worker is stopped.
7. Start the worker and confirm the job reaches `succeeded`. The sandbox notification logs `delivered:false`; it does not contact a recipient.

## Inspect and recover

Use `docker compose logs --since=10m api tracking worker`; inspect `outbox_jobs` status/attempt counts and `shipment_events` event time versus receive time. Confirm a late GPS sample remains in history but does not replace the latest-position projection. Escalate persistent dead-letter jobs for operator review; do not delete event history to clear a backlog.

## RCA worksheet

- Impact and start/end time:
- Detection signal and request IDs:
- Trigger and root cause:
- Why retries did or did not recover:
- Data integrity checks performed:
- Corrective change and regression test:
- Follow-up owner and due date:
