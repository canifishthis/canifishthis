#!/bin/bash
# STAGING ONLY: upload a release + feeds + sql.js wasm to bc-fishing-regulations-staging in publish.py's order (tiles,
# basemap, data files, synopsis, then the manifest LAST), then clear what the release does not name (T433), under the
# `release/` prefix the app reads (app/apps/mobile/src/config.ts). Needs the rclone remote `r2:`.  Usage: deploy/staging/upload.sh [r-<id>]
# T225 Phase A: the feeds Worker runs on a schedule and OWNS feeds/** and private/** — the clear spares them; the local
# feed copies only SEED a key that is missing (never overwrite the worker's newer output); clim.json (the worker's input)
# goes up when it differs; then sync-inputs.sh (the list in pipeline.deliver.sync_inputs: DFO entries + wording, roster, in-season matches).
set -euo pipefail
cd "$(dirname "$0")/../.."
# (T1445) MIN_APP_VERSION set but EMPTY is refused, before anything: the stamp step below would take it as "remove the
# minimum" and a zstd release (stamped 1.1.0) would reach staging with none (W46: no silent fallback). Unset it, or give a version.
if [ "${MIN_APP_VERSION+set}" = set ] && [ -z "$MIN_APP_VERSION" ]; then
  echo "upload: refused — MIN_APP_VERSION is set but empty; unset it (the manifest's stamp holds) or give x.y.z" >&2
  exit 1
fi
BUCKET=bc-fishing-regulations-staging            # hardcoded: this script must never name a production bucket
D="r2:$BUCKET"
REL=${1:-$(cat data/release/LATEST)}
R=data/release; M=$R/$REL/manifest.json
[[ -f $M ]] || { echo "upload: no $M" >&2; exit 1; }
# (T994 #28) every local input is checked before anything is sent (it was an optional `if -d` far below: a missing
# HYDAT folder was skipped in silence here and stopped production only after its tiles and data had gone up)
[[ -d data/generated/gauges/hydat_daily ]] || { echo "upload: no data/generated/gauges/hydat_daily (scripts/update-hydat.sh)" >&2; exit 1; }
q() { python3 -c "import json,sys;m=json.load(open('$M'));print(eval(sys.argv[1]))" "$1"; }
# (guard, 2026-10-30) refuse a release whose paint/salmon format needs a newer app than the oldest the manifest lets apply
# it (MIN_APP_VERSION, or the manifest's stamp). The table and the rule: pipeline/deliver/release/app_gate.py (one copy:
# `pipeline release` runs the same check before it promotes).
MIN_APP_VERSION=${MIN_APP_VERSION-} .venv/bin/python -m pipeline.deliver.release.app_gate "$M"
# (T573/T757) a release that BINDS a closed-area piece goes only to a bucket whose feeds worker emits pieces
# (/status.json dfo.pieces): else the app's chains skip the piece and its year-round closure reads open. (T788 #1) the
# worker is named HERE, never taken from the caller's shell (a stray FEEDS_URL asked another worker in silence)
FEEDS_URL=https://bc-fishing-feeds-staging.horvath-dawson.workers.dev \
  .venv/bin/python -m pipeline.deliver.release.pieces_gate "$M"
# (T483 fast-fail; caught 2026-11-09: r-d14bdb180f55 went up with minAppVersion 0.7.0 while the live staging site was
# 0.6.9, so the smoke test failed only AFTER the upload) the live site must be at least the oldest app this release lets
# apply it — checked before anything is sent; it names the site redeploy. SITE_CHECK_SKIP=<reason> skips it (printed).
MIN_APP_VERSION=${MIN_APP_VERSION-} .venv/bin/python -m pipeline.deliver.release.site_gate "$M"
# (T533) CI on HEAD (app-ci, pipeline-ci) is not red, nor its newest finished run when HEAD has none: before anything is
# sent. CI_CHECK_SKIP=<reason> skips it (printed; `pipeline release --no-ci-check` passes its reason).
.venv/bin/python scripts/ci_status.py
# (T1169 3) the wasm uploaded below is the engine the web app checks for: before anything is sent
deploy/engine-wasm-check.sh
IMM="Cache-Control: public, max-age=31536000, immutable"
cp_() { rclone copyto "$1" "$D/$2" --s3-no-check-bucket "${@:3}"; }
CLIM_PY=python3; [ -x .venv/bin/python ] && CLIM_PY=.venv/bin/python
TILES=$(q "m['tiles']['current']['id']")
# (T412) RUN TIMING HAS ONE PUBLISHER, feeds-runtiming.yml. This release ships the BINDING BASE of its map (`pipeline
# deliver` stages it in data/generated/runtiming/feed/release/); it goes to private/, then the workflow is started for
# these tiles and runs WHILE the rest uploads; the pointer (release/manifest.json) is written last, after it (below).
RT=data/generated/runtiming/feed/release
RT_TV=$(python3 -c "import json;print(json.load(open('$RT/base.json'))['tile_version'])") \
  || { echo "upload: no run-timing base at $RT — run pipeline.deliver all"; exit 1; }
[[ "$RT_TV" == "$TILES" ]] || { echo "upload: the run-timing base is for $RT_TV, the release's tiles are $TILES"; exit 1; }
RT_BASE=$(python3 -c "import json;print(json.load(open('$RT/base.json'))['base'])")
# (T485) NOTHING TO REDO: when staging's run timing already names these tiles and its binding base is byte-identical to
# this release's, the workflow would publish nothing — skip it (it fetches PSF + open.canada.ca, and an outage there
# blocked r-1b4f54fb6ed9 on 2026-11-07). Said out loud; any difference runs the workflow as before.
RT_KEY="private/runtiming/base/${TILES%%.*}.json.gz"
# (T994 #19) a missing object is "not there yet" (the workflow runs); a failed read STOPS, said with rclone's words (a
# dead rclone or expired credentials once read as "staging has no run timing", hidden behind 2>/dev/null || true)
source deploy/lib/r2-object.sh
RT_HAVE=""; RT_SAME=""; RT_TMP=$(mktemp -d); trap 'rm -rf "$RT_TMP"' EXIT
rc=0; r2_read "$D/runtiming/index.json" "$RT_TMP/index.json" || rc=$?
case $rc in
  0) RT_HAVE=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['tile_version'])" "$RT_TMP/index.json") \
       || { echo "upload: $D/runtiming/index.json names no tile_version (above)" >&2; exit 1; } ;;
  1) echo "run timing: $D has no runtiming/index.json yet" ;;
  *) echo "upload: could not read $D/runtiming/index.json (rclone, above): nothing was sent" >&2; exit 1 ;;
esac
if [[ "$RT_HAVE" == "$TILES" ]]; then
  rc=0; r2_read "$D/$RT_KEY" "$RT_TMP/base.json.gz" || rc=$?
  (( rc <= 1 )) || { echo "upload: could not read $D/$RT_KEY (rclone, above): nothing was sent" >&2; exit 1; }
  if (( rc == 0 )) && cmp -s "$RT/$RT_BASE" "$RT_TMP/base.json.gz"; then RT_SAME=1; fi
fi
# the workflow runs the code on GitHub: refuse a local commit it would not see. (T995) A release ships from its own
# branch, release/<app.json's version> (scripts/ci_paths.py names it; `python -m pipeline release --cut` makes it), and
# the workflow runs that branch's copy.
GH_REPO=$(python3 scripts/ci_paths.py repo); GH_REF=$(python3 scripts/ci_paths.py release-branch)
git fetch -q origin "$GH_REF" \
  || { echo "upload: cannot fetch $GH_REF from origin (above): a release ships from its release branch — python -m pipeline release --cut <version> makes it" >&2; exit 1; }
RT_RUN=""
if [[ -n "$RT_SAME" ]]; then
  echo "run timing: staging already has it for $TILES with the same binding base — workflow not started (T485)"
else
rclone copyto "$RT/$RT_BASE" "$D/$RT_KEY" --s3-no-check-bucket --checksum
# (T995 review) HEAD must BE the branch's tip: an ancestor (a pre-cut main commit, a stale checkout) would upload other
# code than the workflow runs
[[ $(git rev-parse HEAD) == "$(git rev-parse "origin/$GH_REF")" ]] \
  || { echo "upload: HEAD is not the tip of origin/$GH_REF (the run-timing workflow runs GitHub's copy): git switch $GH_REF && git pull --ff-only, or push the release's own commits" >&2; exit 1; }
# (T666 item 6) the START is retried on its own, bounded and said out loud (scripts/start-workflow.sh: WF_START_TRIES,
# default 3, WF_START_WAIT s apart; build 27: GitHub refused the start and the only retry was the whole release
# command). Exit 75 = nothing was started; (T994 #20) 76 = GitHub accepted the dispatch but its run could not be named
# or read, so it may be running: never said as "did not start" (a blind rerun dispatches it twice). Either way nothing
# that moves the pointer has been sent yet.
RT_RUN=$(scripts/start-workflow.sh "$GH_REPO" "$GH_REF" feeds-runtiming.yml "feeds — run timing" -f upload=true -f tiles="$TILES") \
  || { rc=$?
       if [[ $rc == 76 ]]; then
         echo "upload: the run-timing workflow was dispatched, but its run could not be read (above): look at" \
              "https://github.com/$GH_REPO/actions before a rerun (a rerun dispatches it again); the release pointer was NOT written"
       else echo "upload: the run-timing workflow did not start (above); the release pointer was NOT written"; fi
       exit "$rc"; }
echo "run timing: workflow run $RT_RUN started for $TILES"
fi
rclone copy "$R/tiles/$TILES" "$D/release/tiles/$TILES" --s3-no-check-bucket --transfers 16 --header-upload "$IMM" \
  --exclude "*.pbf"
rclone copy "$R/tiles/$TILES" "$D/release/tiles/$TILES" --s3-no-check-bucket --transfers 16 --header-upload "$IMM" \
  --include "*.pbf" --header-upload "Content-Type: application/x-protobuf"
# (T1604) every tile patch the manifest names (`tiles.patches[].url`, release-relative), with the tiles' immutable header, before the
# pointer: a phone holding an older archive asks for it, and a 404 costs it the size saving and reports a failure. A named patch the
# disk lacks stops the upload here (rclone copyto fails on a missing source).
# read into a variable first: a failing `q` stops the script here (set -e), before the pointer (a `done < <(q ...)` hides its status)
PATCHES=$(q "'\n'.join(p['url'] for p in (m['tiles'].get('patches') or []))")
while IFS= read -r PATCH; do
  if [[ -n $PATCH ]]; then   # (not `[[ ]] && cp_`: its status 1 on the empty line would end the loop, and the script under set -e)
    cp_ "$R/$PATCH" "release/$PATCH" --header-upload "$IMM" --header-upload "Content-Type: application/octet-stream"
  fi
done <<<"$PATCHES"
# (T1604) the clear below must not delete them: each patch this manifest names is spared (the previous manifest's are, with its keys)
PATCH_KEEP=()
while IFS= read -r PATCH; do
  if [[ -n $PATCH ]]; then PATCH_KEEP+=(--exclude "release/$PATCH"); fi
done <<<"$PATCHES"
# (T270) the map's fonts + sprites at the fixed path the app falls back to (data host /map-assets/v1/), from the release's own folder
rclone copy "$R/$(q "m['tiles']['assets']['url']")" "$D/map-assets/v1" --s3-no-check-bucket --transfers 16 --header-upload "$IMM" \
  --exclude "assets.json" --exclude "*.pbf"
rclone copy "$R/$(q "m['tiles']['assets']['url']")" "$D/map-assets/v1" --s3-no-check-bucket --transfers 16 --header-upload "$IMM" \
  --include "*.pbf" --header-upload "Content-Type: application/x-protobuf"
BM=$(q "m['basemap']['url']"); cp_ "$R/$BM" "release/$BM" --header-upload "$IMM"
rclone copy "$R/$REL" "$D/release/$REL" --s3-no-check-bucket --transfers 16 --include "*.gz" --header-upload "$IMM" \
  --header-upload "Content-Encoding: gzip" --header-upload "Content-Type: application/octet-stream"
SYN=$(q "m['synopsis']['url']"); cp_ "$R/$SYN" "release/$SYN" --header-upload "$IMM" --header-upload "Content-Type: application/pdf"
# (T1337) NO STATION FILES: a station's file is made by the gauge run into one of 16 shard objects (feeds/live/shards/), and the
# data worker serves <station>.json from them. Seeding the per-station objects would only leave 438 dead keys behind.
# (filter rules, in this order: rclone's mixed --include/--exclude order is indeterminate and let clim.json through)
rclone copy data/generated/gauges/feeds "$D/feeds/live" --s3-no-check-bucket --transfers 32 \
  --filter "- [0-9][0-9][A-Z][A-Z][0-9][0-9][0-9].json" --filter "- clim.json" --filter "- temp_history.json" --filter "+ *.json" --filter "- *" --ignore-existing \
  --header-upload "Cache-Control: public, max-age=300" --header-upload "Content-Type: application/json"
# (T554 item 4) never an older HYDAT's envelope back over a newer one (the HYDAT workflow may have written it while the
# Mac had not run scripts/update-hydat.sh): pipeline.gauges.feed.clim_guard says put (0) or skip (3, said)
CG=0; "$CLIM_PY" -m pipeline.gauges.feed.clim_guard --local data/generated/gauges/feeds/clim.json --remote "$D/feeds/live/clim.json" || CG=$?
[[ $CG == 0 || $CG == 3 ]] || { echo "upload: clim.json could not be compared with R2's (above); stopped" >&2; exit 1; }
[[ $CG == 0 ]] && rclone copyto data/generated/gauges/feeds/clim.json "$D/feeds/live/clim.json" --s3-no-check-bucket --checksum \
  --header-upload "Cache-Control: public, max-age=300" --header-upload "Content-Type: application/json"
# (T274) HYDAT daily means per station (pipeline.gauges.feed.hydat_daily; static between HYDAT releases): what dayFlow.ts
# reads. (T994 #28) required, checked at the top, as production's
rclone copy data/generated/gauges/hydat_daily "$D/feeds/hydat" --s3-no-check-bucket --transfers 32 --include "*.json" \
  --header-upload "Cache-Control: public, max-age=86400" --header-upload "Content-Type: application/json"
rclone copy data/generated/regs/dfo_salmon/feed "$D/feeds/dfo" --s3-no-check-bucket --include "*.json" --ignore-existing \
  --exclude "feed.notified.json" \
  --header-upload "Cache-Control: public, max-age=300" --header-upload "Content-Type: application/json"
for w in app/node_modules/sql.js/dist/sql-wasm-browser.wasm app/node_modules/sql.js/dist/sql-wasm.wasm; do
  cp_ "$w" "$(basename "$w")" --header-upload "Content-Type: application/wasm" --header-upload "Cache-Control: public, max-age=86400"
done
# (T412) ATOMIC SWITCH: the release pointer flips only once run timing for THIS release's tiles is on R2 (the workflow
# started above publishes it; same tiles as the live feed and nothing new: it publishes nothing, the index already
# names them). A failed run stops here without writing the pointer; fix it and rerun this script.
if [[ -n "$RT_RUN" ]]; then
  echo "run timing: waiting for workflow run $RT_RUN"
  gh run watch "$RT_RUN" -R "$GH_REPO" --exit-status --interval 20 >/dev/null \
    || { echo "upload: the run-timing workflow failed: https://github.com/$GH_REPO/actions/runs/$RT_RUN — the release pointer was NOT written"; exit 1; }
fi
RT_LIVE=$(rclone cat "$D/runtiming/index.json" --s3-no-check-bucket | python3 -c "import json,sys;print(json.load(sys.stdin)['tile_version'])")
[[ "$RT_LIVE" == "$TILES" ]] || { echo "upload: runtiming/index.json names $RT_LIVE, the release's tiles are $TILES — pointer NOT written"; exit 1; }
# (T537) THE POINTER-COUPLED GROUP goes up LAST, in order: run timing (above, the workflow done) → the worker's inputs
# and the in-season links (sync-inputs.sh; it only VERIFIES the matches name this release — `pipeline release` resolved
# them before its promote) → the pointer. A failure anywhere before leaves the old pointer, inputs and links live together.
deploy/staging/sync-inputs.sh
# (T251) the publish day (kept once set) and, with MIN_APP_VERSION=x.y.z, the oldest app that may apply it: stamped
# into the manifest here, never by the build; neither moves a file, the tiles or the release id (nothing re-uploaded)
.venv/bin/python -m pipeline.deliver.release.stamp "$M" ${MIN_APP_VERSION+--min-app-version "$MIN_APP_VERSION"}
# (T1493 step 6) THE POINTER IT REPLACES IS KEPT, as production keeps it (deploy/prod/upload.sh): release/manifest.previous.json,
# so `make rollback-data` (deploy/prod/rollback.sh --bucket <staging>) can put the data back on staging, rehearsing the
# production rollback. The same release again keeps the previous pointer as it is (else it would name the live one).
PREV_REL=""; PREV_KEEP=()
rc=0; r2_read "$D/release/manifest.json" "$RT_TMP/live-manifest.json" || rc=$?
case $rc in
  0) NOW=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['data_release'])" "$RT_TMP/live-manifest.json")
     if [[ $NOW != "$REL" ]]; then
       echo "keep the current pointer ($NOW) as release/manifest.previous.json (for make rollback-data)"
       rclone copyto "$D/release/manifest.json" "$D/release/manifest.previous.json" --s3-no-check-bucket
     fi ;;
  1) echo "no current pointer on $D: nothing to keep for a rollback" ;;
  *) echo "upload: could not read $D/release/manifest.json (rclone, above): the pointer was NOT written" >&2; exit 1 ;;
esac
rc=0; r2_read "$D/release/manifest.previous.json" "$RT_TMP/prev-manifest.json" || rc=$?
case $rc in
  0) PREV_REL=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['data_release'])" "$RT_TMP/prev-manifest.json")
     # every key the previous release names is spared by the clear below (its tiles, folder, basemap, synopsis)
     # read into a variable first: a failed read stops the upload here (set -e), before the pointer and the clear
     keys=$(python3 -c "
import json,sys; m=json.load(open(sys.argv[1]))
print('release/manifest.previous.json'); print('release/tiles/'+m['tiles']['current']['id']+'/**')
print('release/'+m['data_release']+'/**'); print('release/'+m['basemap']['url']); print('release/'+m['synopsis']['url'])
for p in m['tiles'].get('patches') or []: print('release/'+p['url'])" "$RT_TMP/prev-manifest.json")
     while IFS= read -r k; do PREV_KEEP+=(--exclude "$k"); done <<<"$keys" ;;
  1) ;;
  *) echo "upload: could not read $D/release/manifest.previous.json (rclone, above): the pointer was NOT written" >&2; exit 1 ;;
esac
cp_ "$M" release/manifest.json --header-upload "Cache-Control: no-cache" --header-upload "Content-Type: application/json"
# (T433) THE CLEAR COMES AFTER THE POINTER: everything this release does not name goes now, so a failure anywhere above
# leaves the old manifest + release live. Spared: (T199/T412) runtiming/ (feeds-runtiming.yml, its only publisher),
# (T251) test/ (the update-test channel), feeds/ + private/ (the worker's), app/android/, (T894) app/ios/ (the iPhone's
# version files: appstore.json + one per version), (T1715) pr-shots/ (the phone pictures pull requests link to), and this release's own keys.
echo "clear $D of what $REL${PREV_REL:+ and the previous $PREV_REL} do not name (except feeds/, private/, runtiming/, test/, app/android/, app/ios/, pr-shots/)"
rclone delete "$D" --s3-no-check-bucket --exclude "feeds/**" --exclude "private/**" --exclude "runtiming/**" --exclude "test/**" --exclude "app/android/**" --exclude "app/ios/**" --exclude "pr-shots/**" \
  --exclude "release/manifest.json" --exclude "release/tiles/$TILES/**" --exclude "release/$REL/**" --exclude "release/$BM" \
  --exclude "release/$SYN" --exclude "map-assets/v1/**" --exclude "/*.wasm" ${PATCH_KEEP[@]+"${PATCH_KEEP[@]}"} ${PREV_KEEP[@]+"${PREV_KEEP[@]}"}
# (T442) test/ is spared, but its manifest names the release just cleared: pointed at this one, or a test-channel
# build's fresh install 404s on every file ("The map data could not be loaded"; walk-063)
# (T537) a failed reset STOPS (it was a WARNING: a fresh test-channel install then 404s — no silent fallbacks)
node deploy/staging/test-updates.mjs reset >/dev/null || { echo "upload: test/ was NOT reset — run: node deploy/staging/test-updates.mjs reset" >&2; exit 1; }
echo "uploaded $REL to $D"; rclone size "$D"
# (T241) the smoke test against the live staging site + this bucket; SMOKE=0 skips it. (T1478 rc.3) without the
# `noindex` group: the site and workers it checks deploy after the data (site-all.sh's smoke runs it)
if [[ "${SMOKE:-1}" != 0 ]]; then node app/tools/smoke-staging.mjs --only http,browser,desktop --shots "${SMOKE_SHOTS:-app/dist/smoke-staging}"; fi
