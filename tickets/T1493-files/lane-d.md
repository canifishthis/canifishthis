# T1493 lane D: phone-shot (step 4), notes

PR #738. Spec: `spec-phone-shot.md`. Command: `app/tools/testbed/phone-shot.sh --pr N [--full | --js-only]`
(`make phone-shot` = lane C's wrapper around it; arguments pass through).

## Proof (2026-12-09, kept n1_pixel_mapbox, this Mac, heavy.sh pool)

- Real PR comment with 6 shots + video: PR #738's phone-shot comment (marker `<!-- phone-shot -->`, edited in place per run).
- D1 full (`--full`, Gradle build, caches warm): build 100 s, scenario 361 s, publish 12 s, total 492 s. A cold
  Gradle build is ~5 min here (the run that fell back to full: 292 s), ~10 min on a clean cache.
- D2 JS-only: repack 13 s (expo export:embed + hermesc + zipalign + sign), scenario ~6 min, total 385 s. The bundle of the
  repack is byte-identical to Gradle's for the same commit (sha-256 13104fe3..., `js-repack.mjs <apk> <out> --verify-same`).
- The scenario (6 min) is now the cost, not the build. Not trimmed: it is the fixed walk the spec names.

## Finds

1. `session.sh` ignored a failed `adb install` (`install && log`): a run then tested the app the emulator already held.
   The kept emulator held versionCode 52, main builds 50 (INSTALL_FAILED_VERSION_DOWNGRADE). Now the batch ends on a failed
   install; a downgrade is retried once with `-d` (works on the emulator image, data kept). First run's pictures were of the
   old app and were discarded.
2. `rclone copyto` to the staging bucket needs `--s3-no-check-bucket` (CreateBucket 403), as deploy/staging does.
3. Byte-identical bundles need Gradle's file names (`index.android.bundle`, `.packager.map`, `-w`, `-output-source-map`):
   the bundle carries its map's name and a content debugId.
4. `apksigner verify` names the scheme in each line (V2 vs V3.0): compare the digest only.
5. Not verified: the second slot (`PHONE_SHOT_SLOT=b`, n1_pixel_b, a fresh install and a data download); the dev-client
   route (needs `expo-dev-client` in app/package.json, not mine) was replaced by the repack, which needs no new dependency.
6. The kept emulator's map shows "2" group pins from spots other lanes left there; the scenario deletes only its own.

## D3: web preview on STAGING's own Worker (owner 2026-12-09: no Pages project)

`app/tools/testbed/web-preview.sh <pr>`: `deploy/staging/site-all.sh --relink --dry-run` (the staging assembly, reused; a fresh
worktree is seeded from main's data/release and app/dist/seo), then `wrangler versions upload -c deploy/staging/site.wrangler.toml
--preview-alias pr-<N>`: a version that is NOT deployed. Never `wrangler deploy` / `versions deploy` there. `preview_urls = true`
set in site.wrangler.toml (one line; `workers_dev` stays false).
Verified on the real account: version f185936e-2ba9-4766-8f21-814debd2b31d uploaded (197 s upload, ~12 min whole script, SEO
relink dominates); `wrangler deployments list` still shows the live version 31626fec-... at 100 % and staging's
/site-release.json unchanged. NOT verified: the alias URL for 200. wrangler printed none: Preview URLs is a non-versioned setting,
applied by the next deploy of staging or the dashboard toggle (Workers > bc-fishing-regulations-staging > Settings > Domains &
Routes). I did not read wrangler's OAuth token to call the API (blocked) nor deploy. Owner/coordinator: toggle it once, then
`curl -s -o /dev/null -w %{http_code} https://pr-738-bc-fishing-regulations-staging.<subdomain>.workers.dev/`.
The preview shares staging's R2 bucket binding (CARDS): the worker's private/cards-missing markers are written there; accepted.
CI later (step 9): the same `versions upload` in a job with `environment: staging` (secrets CLOUDFLARE_API_TOKEN/ACCOUNT_ID
live in that environment, no Pages project).

## Retention

`pr-shots/` objects live 14 days (`rclone delete --min-age 14d r2:bc-fishing-regulations-staging/pr-shots`, staging only), by
lane A's cleanup or by hand. Phone-shot cannot run on a GitHub runner (the Mac is the device, G9): local, on demand.
