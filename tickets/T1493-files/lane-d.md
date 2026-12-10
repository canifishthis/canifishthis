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

## D3: web preview URL (not deployed: needs the owner's Cloudflare Pages project + token)

`app/tools/testbed/web-preview.sh <pr> [--export-only]`; the export step ran green here. Deploy = `wrangler pages deploy
app/dist/web-staging --project-name canifishthis-preview --branch pr-<N>`; URL `https://pr-<N>.canifishthis-preview.pages.dev`.
One-time (owner): `wrangler pages project create canifishthis-preview --production-branch main`, a token with Pages: Edit
as GitHub secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (environment `staging`).

## Snippets for lane A (workflows)

Web preview job, PRs that touch the app's UI (path filter `app/apps/mobile/src/**`, `app/packages/*/src/**`), no secrets on
fork PRs (job `if: github.event.pull_request.head.repo.full_name == github.repository`):

```yaml
web-preview:
  runs-on: ubuntu-latest
  environment: staging
  permissions: { contents: read, pull-requests: write }
  steps:
    - uses: actions/checkout@v4          # pin by SHA (step 10)
    - uses: pnpm/action-setup@v4
    - uses: actions/setup-node@v4
      with: { node-version-file: .nvmrc, cache: pnpm, cache-dependency-path: app/pnpm-lock.yaml }
    - run: pnpm -C app install --frozen-lockfile
    - run: app/tools/testbed/web-preview.sh ${{ github.event.pull_request.number }}
      env:
        CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
        CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
    - run: gh pr comment "$PR" --body "Web preview: https://pr-$PR.canifishthis-preview.pages.dev"   # edit-last in a real version
      env: { GH_TOKEN: "${{ github.token }}", PR: "${{ github.event.pull_request.number }}" }
```

Retention: `pr-shots/` objects live 14 days (`rclone delete --min-age 14d r2:bc-fishing-regulations-staging/pr-shots`,
staging only), run by lane A's cleanup or by hand. Phone-shot itself cannot run on GitHub (no emulator with Mapbox users on
a runner; the Mac is the device, G9): `make phone-shot` is local, on demand; the PR body says so.
