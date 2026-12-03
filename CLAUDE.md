# personal-gym — rules for Claude

Home workout PWA (Russian UI) for a small invite-only group. Public repository: never commit emails, names, tokens, account ids or user photos.

## Layout
- `frontend/` — React + Vite + TypeScript PWA. Only `react`/`react-dom` at runtime; keep it that way.
- `backend/app/` — one Lambda (Python 3.13, stdlib + boto3 from the runtime). No third-party deps. Tests: `pytest backend/tests`.
- `data/exercises.json` — exercise catalog (source of truth, copied into the Lambda zip and the site). Validate with `python scripts/validate_catalog.py`.
- `terraform/bootstrap/` — applied locally by the owner (state bucket, OIDC deploy role, SSM with private values). Don't change it in wish PRs.
- `terraform/app/` — applied by `deploy.yml` on `main`.

## Processing wishes (scheduled task)
1. In Gmail, find unread messages with subject starting `[gym] Пожелание` and without label `gym-done`.
2. One wish → one branch `wish/<yyyymmdd>-<slug>` → one PR. PR description: the wish text (no author email), what changed, how to check.
3. Allowed: exercises in `data/exercises.json` (keep ids stable, Russian text, `equipment`/`muscles` from the existing vocab), UI texts, styles, new screens/features, bug fixes, tests.
4. Not allowed: IAM/OIDC/bootstrap, allowlist or any SSM values, deleting user data, disabling tests, adding runtime dependencies without saying why in the PR.
5. Photos from wishes are reference only: never commit them. For a new exercise, map it to a free-exercise-db entry (`source_id`) so the import script brings frames; otherwise leave `images` empty.
6. If the wish is unclear, open a PR that only adds a question in its description.
7. Run `pytest backend/tests`, `python scripts/validate_catalog.py` and `cd frontend && npm run build` before pushing. Then add label `gym-done` to the email.
