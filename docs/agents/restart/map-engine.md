# Restart: the map engine chat (T1154's build switch, then the T1155 Mapbox trial)

The chat that finishes T1154's seam and runs the Mapbox trial on a test build. Nothing from it ships to testers or
the stores; MapLibre stays the default and switching back is one setting. State is the T1154 and T1155 tickets and
their ledger rows; this page says how the chat works and what is next.

Owner 2026-12-04: GO, "the go nogo was decided we are doing mapbox on app" (T1155). Mapbox becomes the phone
engine in 0.12.0, step 1 of T1411; where this page says MapLibre stays the default, T1411 now leads.

## Scope (owner 2026-12-03, T1155 "## Owner")
- A trial on a test build, not a release: the next release's map stays MapLibre.
- Order: the build switch merges first, on its own. Then the Mapbox engine code, written WITHOUT a token; the owner
  makes the Mapbox account and tokens from steps this chat hands him. Device tests start once he has them. He
  decides go or no-go from the numbers and pictures.
- MapLibre stays on `pmtiles://file://`. The local tile server (127.0.0.1) is for the Mapbox engine only: on Android
  MapLibre holds http requests offline, fills its cache with them and loses the per-tile ids (T1154 scoping).
- The design notes are T1154's scoping (`T1154-scoping.md` in the archive the ticket names); they overrule the
  owner's pasted handoff where the two differ.

## Where it stands (2026-12-03, evening)
- T1154 MERGED, build switch included (#548). Token plan and single token `canifishthis` in place (#553); T1389 filed.
- `feat/T1155-mapbox-engine` (worktree `~/dev/personal/wt-T1155-mapbox`): the `mapbox` engine folder, the tile-server
  module, the Mapbox anchor spelling, `tools/mapbox-style-check.mjs` (Mac only, 28 looks clean), `session.sh --engine
  mapbox`. Not yet a PR: the first Mapbox APK (heavy.sh testbed, `install offline`) says whether rnmapbox builds here.
- Next: the emulator proof (layers from the local server, airplane mode), the PR, then T1155 Work 3 with numbers and
  same-place pictures, the report and a recommendation. Mapbox's logo/attribution on before any Mapbox tiles show.

## How this chat works
- A worktree off a fresh `origin/main` per branch; never the main checkout. A fresh worktree needs
  `pnpm -C app install --frozen-lockfile --prefer-offline` and a `.venv` link to the main checkout's.
- Every branch pushed. PRs: `scripts/before_pr.sh --title`, a second-agent review, `gh pr merge --merge --auto`.
- Heavy jobs (gates, emulators, APK builds) only through `scripts/heavy.sh`; servers never through it.
- The repo move (T1333) is running elsewhere: `data/source/` and its tools are off limits; continue in
  `~/dev/personal/canifishthis` once the owner says it is live.

## Owed before T1154 can close (on the Mac and phones)
- The device bench on one test-bed APK and one iPhone build, before and after: `perf`, `pan`, `glide`,
  `zoom-pinch`, `switch`, `regs-open`, `offline`, `satellite`, `back-flash`, and the iOS `regs-open`.
- Pictures before and after at the same places, one set per theme and basemap.
- After the build switch: the APK carries the same `libmaplibre.so` build id (`check-loaded.sh`).
- The CI bundle job naming the engine, and `build-apk.sh` checking it.
- The open "## Owner" lines of T1154, answered or moved.

## Finds from 2026-11-26 still to number
- The licences table still holds Esri's name and wording as its own literal (`app/packages/core/src/menu/licences.ts`).
- The ArcGIS key is passed whatever the imagery provider is (`app/apps/mobile/src/config.ts`).
- A kept imagery region of unknown size would add 0 to "Storage used" (unreachable until a `file` region exists).
- The golden style file is re-recorded on any intended look change (`STYLE_GOLDEN=write`).
- The shell still uses MapLibre's gesture prop names and event shapes: T1155's engine adapts to them.
