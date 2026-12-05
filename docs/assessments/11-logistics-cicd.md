# 11 — Logistics CI/CD

**Objective:** Automate tests, lint/builds, dependency scans, image publishing and a controlled deployment path.

**Implementation:** `.github/workflows/ci.yml` runs API tests/build/audit, web build/audit, Python tests and pip-audit. `.github/workflows/release-images.yml` repeats checks before publishing version-tagged images to GHCR.

**Run/check:** GitHub Actions runs after the repository is pushed. Protect `main` and require all three CI jobs.

**Acceptance/evidence:** Workflow YAML parses locally. Hosted runs and staging deployment remain; no cloud account/host has been supplied, so the project does not silently deploy anywhere.
