# Git and GitHub workflow

The repository starts on `main`. Make one branch per assessment or feature, for example `assessment/05-route-optimizer` or `feature/dispatch-capacity-check`. Keep a change focused, run the local checks, then open a pull request for review. Merge only after the required checks pass. Tag a reviewed submission as `assessment-01` through `assessment-15` or use a version such as `v0.1.0`.

To connect a learner-owned GitHub repository:

```sh
git remote add origin https://github.com/<account>/<repository>.git
git push -u origin main
```

If Git has no author identity configured, set your own before making commits:

```sh
git config user.name "Your Name"
git config user.email "your-verified-github-email@example.com"
```

Enable branch protection for `main`, require the `api`, `web`, and `python` CI jobs, and require a review. A `vX.Y.Z` tag triggers container image publishing to GitHub Container Registry; configure the `NEXT_PUBLIC_API_URL` repository variable for the deployed API origin before tagging. Never put an access token in the remote URL or commit `.env`. The local workspace has no remote configured; repository creation and hosted review must happen in the learner's GitHub account.
