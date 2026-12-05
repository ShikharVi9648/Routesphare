# 06 — FastAPI tracking service

**Objective:** Validate GPS events, retain event history, deduplicate retries, project latest position, calculate a rough ETA and summarize fleet movement.

**Implementation:** `services/tracking/app/main.py` writes to PostgreSQL when `DATABASE_URL` is set and uses process memory only for unit tests. Latest position is selected by event time and receive time; older events remain in history. ETA is straight-line distance and carries an explicit limitation.

**Run/check:** From `services/tracking`, activate Python 3.11+, install `requirements.txt`, then run `uvicorn app.main:app --reload --port 8001`. Test with `python -m pytest tests`.

**Acceptance/evidence:** Duplicate, out-of-order, coordinate validation, missing position and service-key tests pass in memory mode. Test database persistence, restart recovery, late event projection and service outage through Compose before completion.
