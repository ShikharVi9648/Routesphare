# 14 — Logistics deployment

**Objective:** Operate services over HTTPS with monitoring, private data services, managed secrets, backups and tested restore.

**Implementation:** `docs/runbooks/deployment.md` covers secret handling, reverse proxy requirements, health checks, backup/restore and rollback. The Compose stack is local HTTP only.

**Run/check:** Use the runbook on an approved staging host. Capture HTTPS/domain evidence, health, backup age, restore duration and rollback checks.

**Acceptance/evidence:** No host, DNS, TLS certificate, cloud secret store, live URL or backup restore is configured. Do not report production deployment as complete.
