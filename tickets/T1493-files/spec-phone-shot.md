# Spec: `phone-shot` (T1493 step 4, lane D; G18)

Goal: a UI PR shows the phone's own look, as pictures and a short video, and a native crash on the way is a red
check. Not a regression suite: the testbed scenarios stay the proof of behaviour.

## Entry

`app/tools/testbed/phone-shot.sh [--pr N] [--no-comment] [--no-upload] [--js-only | --full] [--out DIR]`
(lane C wires `make phone-shot` to it). One command: build, install, run, upload, comment. Exit 0 only when the
scenario passed, no native crash is in logcat, and (unless `--no-upload`) every uploaded link answered 200.

## Steps

1. **Build** (`session.sh --build`, Mapbox release APK, staging data, `test` channel; R8 on; stamp written). With
   `--js-only` (D2) and a kept base APK whose stamp commit differs from HEAD only in the JS allowlist, the bundle is
   rebuilt and put into a copy of that APK instead (`lib/js-repack.sh`); otherwise the full build runs.
2. **Install** on the kept `n1_pixel_mapbox` (`install -r` only). All device work under
   `scripts/heavy.sh phone-shot 30 -- ...`; `PHONE_SHOT_AVD=n1_pixel_b` + `TESTBED_PORT=5584` +
   `HEAVY_LOCK=...heavy-job-4.lock` for the second slot. One slot at a time; the job queues.
3. **Scenario `phone-shot`** (`scenarios/phone-shot.mjs`, fixed): GPS on Cultus Lake, online; screenrecord starts;
   Rules (map) frame; Add spot (At my location, named `PR shot <tag>`, "Skip: spot only"); the spot's page; the Map
   tab with the new pin; the water page of Cultus Lake (Rules, Conditions, Map views); the spot deleted again
   (title prefix only). Each step is a run.mjs step: screenshot, words, pass/fail.
4. **Native-crash check** (`lib/native-crash.mjs`): `logcat -d` (all buffers) is read for `Fatal signal`, `SIGSEGV`,
   `SIGABRT`, `ANR in ca.canifishthis.app` and a `FATAL EXCEPTION` of the app; any hit fails the scenario and the
   lines (never the token) go in the comment. The runner already fails a step on a JS-side crash.
5. **Upload** (`phone-shot-publish.mjs`) to STAGING R2 only (bucket name hardcoded as in `deploy/staging`),
   `pr-shots/pr<N>/<sha7>/`: PNGs, `phone-shot.mp4` (H.264, scaled to 360 px wide with ffmpeg), `report.md`. Each URL is probed
   with `curl` and its HTTP status checked (a 404 fails the run). Objects live 14 days: lane A's cleanup, or
   `rclone delete --min-age 14d`.
6. **Comment** with `gh pr comment`, one per PR: the comment carries the marker `<!-- phone-shot -->` and is
   edited in place on a re-run. It names the build (commit, `libmapbox-maps.so` id from the stamp), wall time per
   phase, the shots as images, the video as a link, and "native crash: none" or the lines.

## Out of scope / refused

PR builds to Play internal (step 8's counter). Anything prod. A fresh install on the kept AVD (A kept rules).
The Mapbox token never reaches a log, comment or file: the publisher only handles PNG/MP4/markdown it wrote.

## Proof

One real PR comment with shots and video, the wall time of a full run (D1) and of a JS-only run (D2). Unit tests:
`node --test app/tools/testbed/lib/native-crash.test.mjs app/tools/testbed/lib/phone-shot-comment.test.mjs`.

## D3 web preview

`web-preview.sh <pr>`: staging's own assembly (`site-all.sh --relink --dry-run`), then `wrangler versions upload --preview-alias
pr-<N>` on the staging Worker: a version that is not deployed, so staging.canifishthis.ca is untouched (never `deploy`).
Needs the Worker's Preview URLs setting on (`preview_urls = true`). The preview shares staging's R2 binding (it writes
private/cards-missing markers there): accepted. Details and the verified/unverified split: `lane-d.md`.
