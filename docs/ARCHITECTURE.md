# Architecture

```mermaid
flowchart LR
  U[Role-based Next.js web UI] -->|HTTPS /api/v1| A[Express business API]
  A --> P[(PostgreSQL system of record)]
  A --> R[(Redis optional cache)]
  A -->|internal API| T[FastAPI tracking and ETA]
  A -->|internal API| O[Python route optimizer]
  A --> I[Sandbox integration adapters]
```

The Express API owns users, shipments, fleet, routes, assignments, delivery proof, maintenance and authorization. FastAPI owns GPS event validation, event history, current-position projection and fleet tracking summaries. The optimizer accepts a bounded planning request and returns an explainable sequence; it does not own shipment data. PostgreSQL is authoritative. GPS event history is append-only; the current-position view is derived from the latest event time with deterministic tie-breaking and never discards late arrivals.

The notification worker uses a PostgreSQL transactional outbox rather than Redis so a committed shipment transition and its notification intent cannot be separated by a process crash. Redis is included for the cache assessment but is currently unused. The map, geocoder, carrier label and notification providers are labeled sandbox mocks and have no external side effects.

See [ASSESSMENTS.md](ASSESSMENTS.md) for implementation status and [runbooks/](runbooks/) for operational evidence.
