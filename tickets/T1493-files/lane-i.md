# T1493 lane I notes: staging deploys from the rc tag (plan step 9)

Spec: `spec-staging-tags.md`. Workflow: `.github/workflows/staging-deploy.yml` (tag `v*-rc.*` + `workflow_dispatch` tag input;
jobs `tag` -> `feeds-worker` -> `site`). New `deploy/staging/ci-release.sh` (rebuilds `data/release/<r-id>` + LATEST from
staging R2, checks size and sha256 of every file, water digests, synopsis; the basemap's size on R2). `deploy/staging/site-all.sh`: on a runner (`GITHUB_ACTIONS=true`) its two
builds skip `scripts/heavy.sh` (macOS `memory_pressure`), said once; on the Mac unchanged. Test:
`pipeline/tests/test_staging_deploy_workflow.py` (+ test_workflow_pins, test_deploy_gates green).

## Owner steps
Done by the coordinator: Environment `staging` (deployment tag rule `v*-rc.*`) and its secret `STAGING_RUN_TOKEN`.
Left:
1. Secrets still repo-level (the env job can read them): `CLOUDFLARE_API_TOKEN` (Workers Scripts edit, staging R2 read),
   `CLOUDFLARE_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` (staging bucket, read). Moving them into `staging`
   (and out of repo secrets, so PR runs cannot read them; feeds-hydat / feeds-runtiming then name `environment:`) is step 10.
2. A tag ruleset on `refs/tags/v*` restricting creation, update and deletion, admins as bypass (NOT created: permission was
   denied). Without it anyone with push can move an rc tag; the `tag` job pins one sha per run, but not a moved tag.
3. REPORT_SALT and NOTIFY_EMAIL_TO stay Cloudflare worker secrets; feeds.sh refuses when either is missing.
4. Later (A7 amendment, plan 7.8): a `prod` Environment with required reviewers and its own secrets for site/worker prod.
5. First proof: after the next rc tag (or `gh workflow run staging-deploy.yml -f tag=vX.Y.Z-rc.N`), staging
   `/site-release.json` and the worker's version equal the tag. NOT RUN: no deploy was triggered.

## Unverified / for other lanes
- Never run on a runner: `ci-release.sh` assumes R2 `release/<r-id>/` holds every file build-seo reads (upload.sh copies
  `*.gz` plus the synopsis; locally the folder also holds `water-digests.json.gz`, same prefix). If the first run lacks
  one, the size check or build-seo names it and the run is red (fails closed).
- `smoke-staging.mjs` may need a browser the runner lacks; `site-all.sh` ends with it, so the first run shows it.
- Wrangler / pieces_gate / sleep + `curl` work as on the Mac; `apt-get install rclone` is the distro's version.
- Lane G: `ci_paths.py` WORKFLOWS lists the four CI workflows only; this one is no PR check, so it is NOT added
  (test_workflow_pins passes without it). `staging-deploy.yml` reads `deploy/staging/*` and `.github/actions/app-setup`:
  no ci_paths change needed.
