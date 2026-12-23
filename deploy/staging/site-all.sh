#!/bin/bash
# STAGING ONLY. THE ONE COMMAND that redeploys the staging site from a clean tree (T544):
#
#   deploy/staging/site-all.sh [--relink] [--dry-run]
#   deploy/staging/site-all.sh --build-only --release <release dir>    (T1493 step 6) steps 1-3 on that release, no deploy
#
#   1. cheap checks first (seconds): LATEST names a release folder with a manifest, the /changes page fits its budget
#      (build-seo --check-changes), the deploy scripts parse, (T1643) Chrome starts when the smoke will need it. Any
#      failure stops here, before the page build.
#   2. web export (`export:web:staging`), under scripts/heavy.sh.
#   3. SEO pages on LATEST (`build-seo.mjs --app app/dist/web-staging`), under scripts/heavy.sh; or with --relink (only the
#      app changed, the SEO pages were built on LATEST already) the stored pages are pointed at the new export's assets.
#   4. deploy/staging/site.sh (merge, noindex, stamp /site-release.json, deploy, then the staging smoke, which prints the
#      site's release and the manifest's). --dry-run goes through to wrangler: nothing is deployed, no smoke runs.
#
# (T1493 step 6) --build-only --release DIR: the release's follows stage runs steps 1-3 on its CANDIDATE, so the site's
# refusals (duplicate titles, budgets, a page that differs from the app) stop the release BEFORE the upload (0.12.0:
# eight pairs of duplicate web titles were found only by this script, after the promote). Nothing is deployed; the
# pages it leaves in app/dist/seo are this release's, so after the release `site-all.sh --relink` deploys them. A dirty
# app/ is said, not refused (nothing is deployed from it).
# (T1643) --pages [--stored]: steps 1-3 on LATEST and stop; GitHub's staging deploy keeps the finished build before it runs
# site.sh. --stored: a stored finished build (site-store.py) stands in for steps 2-3 when all that decides it is the same and
# every file is whole; otherwise a full build, and the log says why. SITE_DAY=YYYY-MM-DD: the day the pages are for (site-store.py find).
# HEAVY_LOCK=<path> picks the heavy-job lane (default: heavy.sh's own). Nothing here touches production.
set -euo pipefail
cd "$(dirname "$0")/../.."
RELINK=0; BUILD_ONLY=0; PAGES=0; STORED=0; D=""; PASS=()
while (( $# )); do
  case "$1" in
    --relink) RELINK=1 ;;
    --build-only) BUILD_ONLY=1 ;;
    --pages) PAGES=1 ;;
    --stored) STORED=1 ;;
    --release) D=${2:?--release needs a release folder}; shift ;;
    *) PASS+=("$1") ;;
  esac; shift
done
[[ $BUILD_ONLY == 0 || -n $D ]] || { echo "site-all: --build-only needs --release <release dir>" >&2; exit 2; }
[[ $BUILD_ONLY == 1 || -z $D ]] || { echo "site-all: --release is for --build-only (a deploy is always LATEST)" >&2; exit 2; }
[[ $BUILD_ONLY == 0 || $RELINK == 0 ]] || { echo "site-all: --build-only builds the pages; --relink is for a deploy" >&2; exit 2; }
[[ $PAGES == 0 || $((BUILD_ONLY + RELINK)) == 0 ]] || { echo "site-all: --pages is a full build on LATEST: no --build-only, no --relink" >&2; exit 2; }
[[ $STORED == 0 || ( $PAGES == 1 && -n ${SITE_DAY:-} ) ]] || { echo "site-all: --stored needs --pages and SITE_DAY" >&2; exit 2; }
if [[ -z $D ]]; then R=$(tr -d '[:space:]' < data/release/LATEST); D=data/release/$R; else R=$(basename "$D"); fi
W=app/dist/web-staging; S=app/dist/seo
# (T1714, ops-5) the export the pages in $S name: relink needs ITS asset names. Not the last deployed export's: the pages a
# release's --build-only left name an export that was never deployed. Beside $S, not in it: $S goes to the site.
PAGES_APP=app/dist/seo-app-index.html
# (T1493 step 9) a GitHub runner is one isolated VM: heavy.sh guards the Mac's memory and lanes (memory_pressure), so there
# the two builds run directly (said once); on the Mac nothing changes.
heavy() { if [[ ${GITHUB_ACTIONS:-} == true ]]; then shift 3; "$@"; else scripts/heavy.sh "$@"; fi; }
[[ ${GITHUB_ACTIONS:-} != true ]] || echo "site-all: GitHub runner: the builds run without scripts/heavy.sh"

echo "site-all: release $R ($([[ $BUILD_ONLY == 1 ]] && echo "build only, $D" || echo LATEST))"
# 1. cheap checks ------------------------------------------------------------------------------------------------------
[[ -f $D/manifest.json ]] || { echo "site-all: $D/manifest.json is missing (LATEST names a release that is not here)" >&2; exit 1; }
for f in deploy/staging/site.sh deploy/staging/site-all.sh; do bash -n "$f"; done
# (T1493) an app older than the release's oldest app draws no map: refused before the build, not found by the smoke after it
[[ $BUILD_ONLY == 1 ]] || .venv/bin/python -m pipeline.deliver.release.site_gate "$D/manifest.json" --building app/apps/mobile/app.json
# (2026-11-14) THE SITE IS BUILT FROM A COMMIT: an export of a working tree holding other lanes' uncommitted app/ edits
# went to staging once (a tap opened nothing). A dirty app/ is refused unless SITE_DIRTY_OK=<reason>, printed here; build
# from a clean worktree (`git worktree add --detach <dir> <sha>`). site.sh asks again (T788 #4: it did not on its own),
# stamps the EXPORT's commit (read from its bundle) + this dirty flag in /site-release.json; the staging smoke prints them.
SITE_COMMIT=$(git rev-parse HEAD); dirty=$(git status --porcelain -- app)
if [[ -n $dirty && $BUILD_ONLY == 1 ]]; then
  echo "site-all: --build-only: app/ has $(wc -l <<<"$dirty" | tr -d ' ') uncommitted path(s); built anyway (nothing is deployed)"
  SITE_DIRTY=true
elif [[ -n $dirty ]]; then
  if [[ -z ${SITE_DIRTY_OK:-} ]]; then
    echo "site-all: app/ has uncommitted changes: the site must be built from a commit (a clean worktree), or SITE_DIRTY_OK=<reason>" >&2
    head -20 <<<"$dirty" >&2; exit 1
  fi
  echo "site-all: SITE_DIRTY_OK: building $SITE_COMMIT with $(wc -l <<<"$dirty" | tr -d ' ') uncommitted app/ path(s) - $SITE_DIRTY_OK"
  SITE_DIRTY=true
else SITE_DIRTY=false; fi
export SITE_DIRTY
# (T1643) the smoke opens the deployed site in Chrome: a machine without one is found now, not after the deploy (2026-12-22)
if [[ $BUILD_ONLY == 0 && ${SMOKE:-1} != 0 && " ${PASS[*]:-} " != *" --dry-run "* ]]; then node app/tools/smoke-staging.mjs --chrome; fi
node app/tools/build-seo.mjs --release-dir "$D" --check-changes
if [[ $RELINK == 1 ]]; then
  [[ -f $S/snapshot.json ]] || { echo "site-all: --relink needs the SEO pages in $S (run without --relink)" >&2; exit 1; }
  built=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).release)' "$S/snapshot.json")
  [[ $built == "$R" ]] || { echo "site-all: --relink: $S was built on $built, LATEST is $R: run without --relink" >&2; exit 1; }
  [[ -f $PAGES_APP ]] || { echo "site-all: --relink: no record of the app export $S was built against ($PAGES_APP): run without --relink" >&2; exit 1; }
fi

if [[ $STORED == 1 ]]; then
  rc=0; python3 deploy/staging/site-store.py open || rc=$?
  case $rc in 0) rm -f "$PAGES_APP"; exit 0 ;; 3) ;; *) exit "$rc" ;; esac   # 3: not used, the reason said; the full build follows
fi

# 2. export -------------------------------------------------------------------------------------------------------------
heavy site-export 50 -- pnpm -C app/apps/mobile export:web:staging

# 3. SEO pages ----------------------------------------------------------------------------------------------------------
if [[ $RELINK == 1 ]]; then
  node deploy/staging/relink-seo.mjs "$S" "$PAGES_APP" "$W/index.html"
else
  rm -f "$PAGES_APP"                       # a build that stops half way leaves no pages to relink
  heavy site-seo 50 -- node app/tools/build-seo.mjs --release-dir "$D" --app "$W" --threads auto ${SITE_DAY:+--date "$SITE_DAY"}
fi
cp "$W/index.html" "$PAGES_APP"

if [[ $BUILD_ONLY == 1 ]]; then
  echo "site-all: --build-only: the SEO pages of $R passed every refusal; nothing deployed (after the release: site-all.sh --relink)"
  exit 0
fi

if [[ $PAGES == 1 ]]; then echo "site-all: --pages: the site of $R is built and passed every refusal; nothing deployed yet"; exit 0; fi

# 4. merge, stamp, deploy, smoke ----------------------------------------------------------------------------------------
deploy/staging/site.sh ${PASS[@]+"${PASS[@]}"}
