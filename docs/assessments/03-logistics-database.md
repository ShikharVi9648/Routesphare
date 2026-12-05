# 03 — Logistics database

**Objective:** Model shipment lifecycle, routes/stops, drivers, vehicles, GPS history, proof, maintenance and notification intent.

**Implementation:** `database/migrations/001_initial.sql` defines PostgreSQL enums, foreign keys, checks, uniqueness, and measured-query-oriented indexes. `database/seed.sql` inserts synthetic demo personas, vehicles, routes and shipments. The migration and seed are mounted into a fresh Compose database.

**Run/check:** `docker compose up -d postgres`; inspect with `psql "$DATABASE_URL" -c '\\dt'`.

**Acceptance/evidence:** Schema and seed have not been exercised against a running server in this environment. Add migration re-run strategy for non-fresh databases, EXPLAIN evidence, and backup/restore results before marking complete.
