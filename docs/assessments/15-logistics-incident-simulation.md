# 15 — Logistics incident simulation

**Objective:** Diagnose incorrect GPS positions, delayed tracking, failed route calculation, queue backlog and notification outage; write a root-cause analysis.

**Implementation:** `docs/runbooks/incident-simulation.md` gives a repeatable tracking outage and worker backlog exercise, data/log inspection commands, recovery steps and an RCA worksheet.

**Run/check:** Execute only with synthetic Compose data. Save timestamps, request IDs, before/after state and regression results under `docs/evidence/`.

**Acceptance/evidence:** The exercise is documented but has not been run because Docker Desktop is unavailable. Add captured logs, a regression test and completed RCA before marking done.
