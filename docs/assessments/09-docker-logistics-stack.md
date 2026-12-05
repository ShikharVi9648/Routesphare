# 09 — Docker logistics stack

**Objective:** Run the web UI, business API, tracker, optimizer, worker, PostgreSQL and Redis with health checks and persistent state.

**Implementation:** `docker-compose.yml` defines all services. PostgreSQL and Redis use named volumes. API/tracking/optimizer images have Dockerfiles; the API image is shared by the notification worker. PostgreSQL runs the migration and sample seed on initial volume creation.

**Run/check:** Copy `.env.example` to `.env`, replace both secrets, then run `docker compose up --build -d`; inspect with `docker compose ps` and service readiness URLs.

**Acceptance/evidence:** Compose configuration validates. Image build and service startup were not verified because Docker Desktop is unavailable in this environment. Redis is provisioned but currently unused; the transactional outbox is in PostgreSQL.
