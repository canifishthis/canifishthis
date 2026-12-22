# T1493 spec: staging deploys from the rc tag (plan step 9; § 7.4, § 7.8; G9, G12)

**Changed 2026-12-21 (the CI review; owner: "I think do both tho").** All six runs so far died at `wrangler secret list`
("No access to the specified resource"). Now: `check-access.sh` asks the token first, in seconds; a push to main that touches the app deploys the site alone, on the release staging serves, but never from a release's cut until it is merged back
(`ci-commit.sh`); a site older than the release's oldest app is refused before the build (`site_gate --building`); wrangler is one exact version.
An rc's site still needs its worker to deploy (W46). The Environment must allow `main` too.
A tag push runs the workflow of the TAGGED commit: `release/1.1.0` was cut before this, so 1.1.0's rc tags run the old one unless this
is cherry-picked there, or the rc is deployed by hand from main (`gh workflow run staging-deploy.yml -f tag=<rc>`). Below is the first design.

**What.** Pushing `vX.Y.Z-rc.N` (or `workflow_dispatch` with a `tag` input) deploys the staging site and the staging feeds
worker from a GitHub runner, with no hand step. Prod stays on the Mac: no prod path is added or changed (A7). Data stays on
the Mac: the rc run (G9) has already put the release on staging R2; the runner reads it, never builds it. The A7 amendment
(site/worker prod by Environment approval) is the owner's later step, written in `lane-i.md`, not made here.

**Today** (read 2026-12-10). `deploy/staging/site-all.sh` = cheap checks, web export, SEO build, `site.sh` (merge, noindex,
`/site-release.json`, `wrangler deploy`, smoke). `deploy/staging/feeds.sh` = worker vitest, secret list (REPORT_SALT,
NOTIFY_EMAIL_TO), backup-bucket expiry, pieces gate, `wrangler deploy`, run the three feed jobs. Both read `data/release/`
and `rclone r2:`; `site-all.sh` wraps its two builds in `scripts/heavy.sh` (macOS `memory_pressure`).

**Shape.** `.github/workflows/staging-deploy.yml`, `on: push tags v*-rc.*` + `workflow_dispatch`; `permissions: contents:
read`; `concurrency: staging-deploy` (never cancelling: a deploy in flight finishes); no schedule.
- `tag` job, no secrets: the tag matches `^v[0-9]+\.[0-9]+\.[0-9]+-rc\.[0-9]+$`, its commit is on `main` or `release/**`
  (else refuse), and prints the commit. It outputs the commit sha; both deploy jobs `needs` it and check out that sha (a moved tag changes nothing mid-run).
- `feeds-worker` job, `environment: staging`: runs `deploy/staging/feeds.sh` unchanged. Its first step is the worker's
  vitest (W46: a red suite deploys nothing, the same command as feeds-worker-ci); it refuses without REPORT_SALT.
- `site` job, `environment: staging`, after `feeds-worker`: runs `deploy/staging/site-all.sh` unchanged (its checks, the
  dirty-tree refusal, the release/LATEST pin, the staging smoke are the proof).
- `deploy/staging/ci-release.sh` (new, small): rebuilds `data/release/<r-id>/` + `LATEST` from staging R2's
  `release/manifest.json` and `release/<r-id>/*.gz`, then checks every manifest file (water digests, synopsis too) against its size and sha256, and the basemap's size on R2; any gap = exit 1.
- `site-all.sh` runs its two heavy builds directly when `GITHUB_ACTIONS=true` (a runner is one isolated VM; heavy.sh's
  guard is the Mac's memory) and says so; elsewhere nothing changes.

**Secrets (G12).** Only in the GitHub Environment `staging`, each in the env of the one step that reads it (STAGING_RUN_TOKEN only in feeds): `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`,
`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `STAGING_RUN_TOKEN`. No PR, `pull_request` or `merge_group` run can reach them:
the workflow has no such trigger and the Environment's deployment branches/tags are limited to `v*-rc.*`. The token is
written to `app/workers/feeds/.run-token` (mode 600) on the runner only, and never echoed.

**Fails closed.** `set -euo pipefail`, no `|| true`. A bad tag, a tag off main/release, a missing secret (named, not
its value), a release that does not match its manifest, a red worker suite, a missing REPORT_SALT, a failed smoke: red
run, nothing after it runs. A worker deployed with the site not yet is a red run, said so, rerun by `workflow_dispatch`.

**Proof.** A static test (`pipeline/tests/test_staging_deploy_workflow.py`): triggers are only the tag and dispatch,
no `pull_request`/`schedule`, every job that reads a secret names `environment: staging`, actions pinned as the other
workflows do, the scripts are called not copied. Live: the next rc tag leaves staging's `/site-release.json` and the
worker's version equal to the tag, with no hand step (first run is unverified until then; owner steps in `lane-i.md`).
