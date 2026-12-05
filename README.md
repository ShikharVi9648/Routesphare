# RouteSphere

RouteSphere is an educational logistics, fleet, dispatch, and delivery tracking platform. It is organized as one monorepo so the 15 handbook assessments build on the same domain model and can be reviewed independently.

> This is a synthetic-data learning project. Maps, notifications, and carrier labels use local adapters; no production provider is configured.

## Stack

- `apps/web`: Next.js App Router, TypeScript, Tailwind CSS
- `services/api`: Node.js, Express, TypeScript, PostgreSQL
- `services/tracking`: Python, FastAPI, Pydantic
- `services/optimizer`: Python route sequencing service
- PostgreSQL and Redis via Docker Compose
- Vitest/Supertest, pytest, Playwright, GitHub Actions

## Run locally

Prerequisites: Docker Desktop, Node.js 24+, Python 3.12+ (or use the containers), and npm.

1. Copy `.env.example` to `.env` and replace development secrets.
2. Start the stateful services: `docker compose up -d postgres redis`.
3. Start the API: `cd services/api && npm ci && npm run dev`.
4. Start tracking: `cd services/tracking && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt && uvicorn app.main:app --reload --port 8001`.
5. Start route optimization in another terminal: `cd services/optimizer && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt && uvicorn main:app --reload --port 8002`.
6. Start the web app: `cd apps/web && npm ci && npm run dev`.

The web UI uses `http://localhost:4000/api/v1` by default; API docs are at `http://localhost:4000/docs`, the complete API contract is in `services/api/openapi.yaml`, tracking docs are at `http://localhost:8001/docs`, and readiness is at each service's `/health/ready` endpoint. Optimizer docs are at `http://localhost:8002/docs`.

## Run assessment checks

```sh
npm test --prefix services/api
npm run build --prefix services/api
npm run build --prefix apps/web
python -m pytest services/optimizer services/tracking/tests
python services/optimizer/benchmark.py
```

The Python services require Python 3.11 or newer. These checks do not replace the PostgreSQL-backed dispatch, backup/restore, browser, and deployment exercises listed in the assessment tracker.

## Assessment status

See [docs/ASSESSMENTS.md](docs/ASSESSMENTS.md) and the [15 assessment-specific guides](docs/assessments/README.md) for requirements, implementation links, evidence, and known limitations. Assessments are delivered as a connected system; the checklist is the source of truth for completion. Do not claim a mock adapter is a live third-party integration.

## Repository workflow

Create a GitHub repository, then add its URL with `git remote add origin <repository-url>`. Push only after reviewing `.gitignore`, the assessment status, and all commits. No secrets or real personal records belong in this repository.
