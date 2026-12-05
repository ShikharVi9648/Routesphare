# 10 — Git collaboration

**Objective:** Use focused branches, reviewed changes, protected main, issues and release tags.

**Implementation:** The local repository has a `main` branch and the workflow is documented in `docs/GIT_WORKFLOW.md`. CI checks run on branch pushes and pull requests. `vX.Y.Z` tags trigger image verification and GHCR publishing.

**Run/check:** Configure `git config user.name` and `git config user.email`, add the learner-owned URL with `git remote add origin ...`, create an assessment branch, then push and open a pull request.

**Acceptance/evidence:** The Git directory is initialized, but no author identity or remote URL is configured. No commit, hosted review, branch protection or release tag is claimed as complete.
