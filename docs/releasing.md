# Releasing & per-series branches

The Odoo Apps Store wants **one branch per Odoo series** (`17.0`, `18.0`, `19.0`, `20.0`),
each with a manifest `version` prefixed by that series (`17.0.1.0.0`, …). We do
this with the least maintenance possible.

## The model: develop on main, generate the rest

- **`main` is the only branch you edit.** It holds the whole module with a
  bare `version` (`1.0.0` — the single source of truth for x.y.z).
- **`17.0` / `18.0` / `19.0` / `20.0` are generated**, never edited by hand. Each is just
  `main` + the manifest `version` rewritten to `<series>.<x.y.z>`.
- They are **force-pushed** from main, so treat them as build artifacts.

This works because the code is genuinely cross-version: version differences are
handled at **runtime** (`session.server_version_info` in the widget, Odoo's
auto-prefixing of the bare manifest version), not by forking the code. The e2e
suite proves one codebase runs on 17/18/19/20.

## How it stays in sync — automatically

`.github/workflows/release-branches.yml` runs on every push to `main` and
regenerates + force-pushes the series branches via `tools/release.sh`. So:

- Merge to `main` → the series branches update themselves. Nothing to do.

To do it by hand (or from a machine):

```bash
tools/release.sh          # update local series branches
tools/release.sh --push   # …and force-push them
```

## Cutting a release

1. Make your changes on `main`; ensure `test/run.sh` passes on each series.
2. Bump `version` (x.y.z) in `addressable_autocomplete/__manifest__.py` per
   semver (increase on any DB-schema change).
3. Push `main`. The branches regenerate as `17.0.<x.y.z>`, etc.
4. In the Apps Store, each series listing points at the repo + its branch and
   picks up the new version. See [apps-store.md](apps-store.md).

## Monitoring for new Odoo versions

`.github/workflows/odoo-version-watch.yml` runs **weekly** (and on demand). It:

1. reads the highest series we test from `tools/release.sh`,
2. checks the official `odoo` Docker image for any newer major, and
3. for each new one, runs the full e2e suite and opens a GitHub issue saying
   whether the module **passes** (just add it — no code changes) or **fails**
   (needs code changes; the run's logs/artifacts show what broke).

So "a new Odoo was released" arrives as a pre-triaged, actionable issue rather
than something to remember to check. Trigger it manually any time from the
Actions tab (**Run workflow**).

Complementary signals worth a human glance:
- Odoo's [supported-versions page](https://www.odoo.com/documentation/19.0/administration/standard_extended_support.html)
  (majors ship ~annually, around October).
- The `odoo/odoo` GitHub repo gains the new series branch months before release —
  useful for early warning (the Docker image only appears near GA).
- Optionally, a Docker-tag tracker (e.g. Renovate watching `library/odoo`) can
  open PRs when new tags land.

## Adding a new Odoo series (e.g. 21.0)

1. Add `"21"` to the matrix in `.github/workflows/e2e.yml` and run
   `test/run.sh 21` — fix anything it surfaces (prefer **runtime** detection on
   main over a branch fork; see below).
2. Add `"21.0"` to `SERIES` in `tools/release.sh`.
3. Push `main`. The `21.0` branch is created automatically.
4. Register the new branch on the Apps Store: see
   [apps-store.md](apps-store.md#add-a-new-odoo-series).

The version-watch picks up the new max automatically.

## If a series ever needs different *code*

First try to handle it on `main` with a runtime check (as we already do for
the many2one value shape). Only if that's truly impossible should a series
branch carry a real patch — and then:

- Remove that series from `tools/release.sh` (so it isn't auto-overwritten), and
- Maintain it by rebasing its patch onto main at release time.

Avoid this if at all possible: keeping every series on one `main` is the whole
point of the low-maintenance model.

## Rules

- **Never commit to a series branch** — changes there are lost on the next
  regenerate/force-push.
- The series branches are **not** e2e-tested in CI (identical code to main);
  main + PRs are.
