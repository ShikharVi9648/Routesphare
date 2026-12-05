# 02 — Logistics backend APIs

**Objective:** Provide validated, role-protected endpoints for shipments, fleet, dispatch, events, proof and maintenance.

**Implementation:** Express routes live in `services/api/src/app.ts`; PostgreSQL access is parameterized in `services/api/src/db.ts`. Dispatch locks resources and shipment rows in one transaction. Error responses are safe and carry a request ID.

**Run/check:** Start PostgreSQL with `docker compose up -d postgres`; run `npm run dev` from `services/api`. Run `npm test --prefix services/api` and `npm run build --prefix services/api`.

**Acceptance/evidence:** API unit/boundary and mock-adapter tests pass. Database-backed success/failure cases, complete driver CRUD, update/pagination totals, and concurrent dispatch proof remain to be captured.
