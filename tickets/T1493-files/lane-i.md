# T1493 lane I notes: staging deploys from the rc tag (plan step 9)

Spec: `spec-staging-tags.md`. Workflow: `.github/workflows/staging-deploy.yml` (tag `v*-rc.*` + `workflow_dispatch` tag input;
jobs `tag` -> `feeds-worker` -> `site`). New `deploy/staging/ci-release.sh` (rebuilds `data/release/<r-id>` + LATEST from
staging R2, checks sizes against the manifest). `deploy/staging/site-all.sh`: on a runner (`GITHUB_ACTIONS=true`) its two
builds skip `scripts/heavy.sh` (macOS `memory_pressure`), said once; on the Mac unchanged. Test:
`pipeline/tests/test_staging_deploy_workflow.py` (+ test_workflow_pins, test_deploy_gates green).

## Owner steps (nothing here was done by the lane)
1. GitHub > Settings > Environments > New `staging`. Deployment branches and tags: "Selected", add tag rule `v*-rc.*`
   (and no branch rule), so no branch or PR run can read its secrets (G12). No required reviewer (staging is automatic).
2. Put these secrets in `staging` (names only): `CLOUDFLARE_API_TOKEN` (Workers Scripts edit, Workers R2 storage read for
   staging, the account's workers.dev), `CLOUDFLARE_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` (staging
   bucket `bc-fishing-regulations-staging`, object read), `STAGING_RUN_TOKEN` (the value in
   `app/workers/feeds/.run-token`). REPORT_SALT and NOTIFY_EMAIL_TO stay Cloudflare worker secrets; feeds.sh refuses
   when either is missing.
3. Step 10: move `CLOUDFLARE_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` out of repo secrets (feeds-hydat /
   feeds-runtiming use them today) into Environments, so PR runs cannot read them; those two workflows then name `environment:`.
4. Later (A7 amendment, plan § 7.8): a `prod` Environment with required reviewers and its own secrets for site/worker prod;
   a prod job needs `environment: prod`. Data prod stays on the Mac behind CONFIRM_PROD. Not made here.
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
