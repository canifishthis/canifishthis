# T1266 — Web: the map ignores a first tap for about 12 s on a slow line

Status: DONE (a5d45a812 #685, 10c69d46c + be5d578e4 #692). Not verified: production or a real phone (the local slow-4G harness stands in: first tap's card 11.3 -> 4.6 s).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1266 | Web: the map ignores a first tap for about 12 s on a slow line | DONE — first tap 11.3 -> 9.5 -> 4.6 s on slow 4G (region on first tap, then option A); not measured on production or a real phone | a5d45a812, 10c69d46c, be5d578e4 | — |

Source: found by the T737 speed lane (2026-11-28) while measuring the first tap; not a tester report (no feedback-log row: that log is for outside feedback, this was found by Claude's own measurement).

## What was measured
- Local web builds of origin/main (a18c6168b) and the T737 branch, both against release r-71d09ad82e81 served locally, Chromium via Playwright, slow 4G (1.6 Mbps down, 750 kbps up, 150 ms, CPU 4x), phone viewport 390x844, fresh profile.
- The first tap is made 3 s after "map usable" (first `map-day` control visible and the tiles quiet) on an unnamed stream (projected from a real vertex, `tools/map-tap.mjs`). With nothing else in the way (the in-season sheet closed first) it does nothing: no pointer cue, no card, no download of its own (no sql-wasm, no water slice). A tap repeated every ~4.5 s lands on the third try: about 12.0-12.1 s after the first (3 of 3 runs, both builds, identical to 0.1 s). Unthrottled, and on good 4G / wifi, the first tap lands at once (landing took 2.7 s / 1.8 s of harness waits, i.e. the first try).
- A slow tap-before-ready cannot be told from a stuck one by the reader: nothing on screen says the map is not ready (the map controls are up).

## Not known
- The cause. Candidates only: the tap handler waits for something (pairing / status paint / sql-wasm / the held pane) that finishes ~15 s after "map usable"; or the map is busy on the main thread under CPU 4x. Not the T737 start gate (same before and after).
- Whether the production site or a real phone shows it (production and devices not measured). The staging site's older app answered a tap at "usable + 3 s" in the T737 notes' runs, so it may be new in main.

## Findings (2026-12-07, lane)
Harness: `node app/tools/first-tap-slow.mjs --url <export> [--profile slow4g] [--wait-ms 3000] [--block '*salmon-*'] [--max-s N]` (Chrome over CDP, one tap, time to the water card). Local export of main, local tile server, slow 4G + CPU 4x, tap 3 s after the notice sheet is closed.
- The tap is NOT ignored by the map: the click arrives and the open starts at once (the engine's wasm is asked in the same ms). It was the card that came late, and a re-tap only looked like the cure.
- Cause 1 (fixed here): `idle` (every tile + the label fade) came ~13 s in; a tap before it opened its water with no region known (`loader.focus` unset), so the release loader read the WHOLE `core` (1.5 MB, 11 s) where the region's slice `core-2` (0.2 MB, 2 s) does. Taps made after the first `idle` read the slice: the "third try lands" of the first measurement. Fix: `useRegion` (web map) also reports the region of the first tap, before the first idle, as a focus only (not first paint). Card 11.3 s -> 9.4-9.5 s (3 runs each).
- Cause 2 (open): the Salmon colouring's 10 files (1.3 MB) start ~2.4 s after the tap, as soon as the tap's `core-2` slice is in (they need core's handles), and share the line with the engine's wasm (659 kB; the local server sends it uncompressed, a CDN's gzip is half). Blocking them: card 4.8 s. A review asked whether the first-tap region report releases them (it counts as "first paint" in `useReleasePrefetch`): it was made not to (a tap only sets the loader focus, `onRegion(id, "tap")`, tested), and the card stayed at 9.4-9.5 s (3 runs) with the colouring still at +2.4 s: they are released by the map's own first `idle`, which lands right after the tap on this line (~13 s in), not by the tap. The wasm is not gated (`releaseOpener`), and off low mode every download starts at once (a pinned T254 rule, `net.test.ts`), so nothing makes the colouring wait for a tap.
- A tap swallowed by the data-update / notices sheet that opens ~10 s in on a slow line is the sheet's: visible, not silent; the harness closes it first.
- Not measured: production, a real phone, the pointer cue (it is drawn on the canvas).
## Options for the rest (owner picked A, 2026-12-07: "A: tap first"; BUILT, see Built)
- A. The engine wasm through the gate at the answer's turn, and extras (the colouring) wait behind a tap's answer in every mode (changes the pinned "off low mode everything at once"; good lines lose nothing: answers are done in under 1 s).
- B. Start the engine's wasm at the first idle moment after load (330 kB gzip in production), ahead of any tap; against T910's quiet spell for unasked files.
- C. Leave it: 9.7 s here, about 5 s with a compressed wasm.

## Built (option A, 2026-12-07)
- `net/gate.ts`: in EVERY mode an extra or an ahead download waits while any answer download is running or waiting (a file already under way is never stopped; a failed answer lets them through). This replaces T254's pinned "off low mode everything starts at once" (`net.test.ts`, re-pinned with a comment citing T1266 A and the owner's "A: tap first").
- `release/drivers/open.web.ts`: the sql.js engine's wasm goes through `net.gate.run(ENGINE_WASM_KEY = "sql-wasm", answer)`, so the Salmon colouring's files start only once the engine is in.
- Tests: `net.test.ts` (answer first off low; the wasm key is an answer in both modes; a good line loses nothing: with no answer there is no wait, and an extra asked beside an answer starts the moment it is in), `open.web.gate.test.ts` (the real opener asks the wasm through the gate as an answer and an extra waits for it).
- Measured (`first-tap-slow.mjs`, local export of this tree vs the same tree without the change, release r-cb33c6f1a341, slow 4G + CPU 4x, tap 3 s after the notice sheet): card 9.5 / 9.5 s before, 4.6 / 4.7 s after (2 runs each); the colouring's 10 files start at +2.3 s before, at +4.5 s (the engine's arrival) after. Wifi: 0.1 s both (no change).
- Not measured: production, a real phone, a compressed wasm from a CDN (about 5 s there before).

## Reproduce
- Harness and raw runs (durable): ~/.claude/projects/-Users-dawson-horvath-dev-personal-BC-freshwater-fishing-regulations/night-notes-2026-11-28-finish-up/T737/ — `measure.py` (env SITE, TAG, KINDS=river, LOWDATA), `serve.mjs`, raw runs in `raw/`, `REPORT.md`; per run the first tap's `attempts` and `landed_after_ms`.
- Build: `EXPO_PUBLIC_DATA_BASE=http://localhost:39499 npx expo export --platform web --output-dir ../../dist/web-local` in app/apps/mobile, then `node ../../tools/web-shell.mjs ../../dist/web-local`; data: `RELEASE=r-71d09ad82e81 TILE_PORT=39499 node app/tools/serve-tiles.mjs` from a checkout with data/; serve the export with `node serve.mjs <dist> 8801`; `TAG=x SITE=http://127.0.0.1:8801/ KINDS=river python3 measure.py slow4g 1`.

## Work
1. Instrument when the tap handler becomes live (what it waits for) on the slow profile; find the ~12 s.
2. Fix it so the first tap lands as soon as the map is shown, or the map says it is not ready (no silent ignore).
3. A pin: a tap made at map-usable on the throttled profile reaches its answer path (smoke `--only firsttap` or the bad-net walk).

## Acceptance
Slow 4G, tap 3 s after map usable: the pointer cue / card paints on the first tap (attempts = 1), same harness; no change on good 4G / wifi.

Severity: medium (a first tap that does nothing reads as a broken app on a rural line; no wrong answer is shown). Depends: none. Size: S to M (finding it is the work). Owner: no.
