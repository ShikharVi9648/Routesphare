# Assessment tracker

Each assessment uses the handbook's common bar: documented runnable behavior, server-side validation and authorization where relevant, success and failure tests, safe errors, meaningful evidence, and an honest statement of mocks and limitations.

Assessment-specific setup, implementation, checks and evidence notes are indexed in [docs/assessments](assessments/README.md).

| # | Assessment | Planned evidence | State |
|---|---|---|---|
| 01 | Logistics frontend | `apps/web/src/app`; responsive dispatcher overview plus driver task, warehouse queue, customer tracking and fleet views | Partial: dispatcher route-planning UI and browser automation remain |
| 02 | Logistics backend APIs | `services/api/src/app.ts`; shipments, dispatch, events, proof, fleet, maintenance, label/geocode and location APIs | Partial: driver CRUD, richer filters, pagination totals and full API contract/tests remain |
| 03 | Logistics database | `database/migrations/001_initial.sql`, `database/seed.sql` | Implemented schema/seed; migration rerun and query-plan evidence remain |
| 04 | Location and role security | `services/api/src/app.ts`; JWT roles, customer ownership, driver assignment, internal tracking key | Partial: automated cross-role matrix and token/session lifecycle review remain |
| 05 | Python route optimization | `services/optimizer/route_optimizer.py`, `services/optimizer/main.py`, `services/optimizer/test_route_optimizer.py`, `services/optimizer/benchmark.py` | Core tests pass; 100-stop benchmark completed in a few milliseconds on this machine; route heuristic remains approximate |
| 06 | FastAPI tracking service | `services/tracking/app/main.py`; persistent GPS events, idempotency, latest position, ETA and fleet summary | Partial: unit suite passes in memory mode; PostgreSQL-backed failure/restart evidence remains |
| 07 | Dispatch and event engine | transactional dispatch, state transitions, delayed-shipment scanner and retryable PostgreSQL outbox in `services/api/src/app.ts` and `services/api/src/worker.ts` | Partial: DB concurrency, retry/dead-letter tests and recovery drill remain |
| 08 | Logistics integrations | `services/api/src/integrations.ts`; sandbox geocode, label reference and notification simulation | Implemented as explicit mocks; live providers intentionally not configured |
| 09 | Docker logistics stack | `docker-compose.yml`, service Dockerfiles, PostgreSQL migration and seed | Partial: Compose validates; image/startup evidence requires Docker daemon |
| 10 | Git collaboration | local `main` branch and `.github/workflows/ci.yml` | Partial: remote URL, reviewed PR, protected branch, release tag need GitHub account/repository |
| 11 | Logistics CI/CD | `.github/workflows/ci.yml`, `.github/workflows/release-images.yml` | Partial: test/build/audit workflow and tag-based GHCR publishing exist; staging deployment and hosted run evidence remain |
| 12 | Tracking and dispatch testing | API boundary tests, tracking tests, optimizer tests | Partial: 6 API tests and 7 Python tests pass; PostgreSQL concurrency/race and browser tests remain |
| 13 | Logistics API documentation | `/docs`, `/docs/openapi.yaml`, `services/api/openapi.yaml`, `docs/postman/` | Contract and Postman collection parse; endpoint-by-endpoint live validation remains |
| 14 | Logistics deployment | `docs/runbooks/deployment.md` | Runbook drafted; no live host, domain, TLS, monitoring or restore evidence configured |
| 15 | Logistics incident simulation | `docs/runbooks/incident-simulation.md` | Reproducible exercise drafted; run/evidence/RCA still required |

## Assessment evidence policy

Use synthetic records only. Screen recordings, live URLs, security scans, backup/restore evidence, and hosted CI results can be added after the learner configures a GitHub remote and a permitted deployment environment. An item above marked partial or with a pending evidence note is not yet complete.

## Completion rule

Mark an item complete only when its behavior exists, automated checks cover the important success and failure cases, the relevant commands pass, and the required evidence is captured or the remaining external dependency is explicitly identified. Mocks must be labeled as mocks; no live domain, production credentials, or real customer data are assumed.
