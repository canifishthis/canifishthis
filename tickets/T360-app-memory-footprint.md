# T360 — App memory footprint

Status: PARTIAL 2026-11-09 — 25a6b7d54, 17d5f0dc3, fe0f4e659, 2bdcc1931, 84ef47b (peak 379 MB on the build-21-era APK; allocator decay A/B unfinished, held out of build 22); left (Claude): the decay A/B rerun (t360-nodecay) and the real-phone GPU memory + Vulkan/OpenGL check

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T360 | App memory footprint: measure Android RSS by screen/feature, find what grows past ~400 MB (T351 crashes at 406/435 MB) | PARTIAL | 25a6b7d54, 17d5f0dc3, fe0f4e659, 2bdcc1931, 84ef47b | 11-09: idle/replaced SQLite closed, per-source panel cache, status index capped, rule-book copy reused; peak 379 MB (old APK) / 314 MB (HEAD+decay, not clean A/B); left: decay A/B … (detail: ticket file); plus T740 (merged) |

Owner 2026-11-03: "could we look into the memory footprint of the app". Evidence: the two 0.4.0 foreground native
crashes (T351) happened at 406 MB and 435 MB in use (one SIGSEGV); background LOW_MEMORY kills at 169 MB (0.3.0, 0.4.0).
Merged in (ticket audit 2026-11-05, owner): the leftovers of T245, T287, T317 — read each file's open items and finish them here; each closes pointing here.

## Done
- Trim (17d5f0dc3): `modules/memory-trim` (Android) answers `onTrimMemory` (RUNNING_MODERATE and up): `onLowMemory()` on
  every MapLibre MapView + M_PURGE_ALL (`mallopt` looked up with `dlsym`, API 26+); JS (`src/memoryTrim.ts`) shrinks
  every SQLite connection (`ReleaseLoader.trim`, `PRAGMA shrink_memory`). iOS: same shrink on `memoryWarning`. A CRITICAL trim frees ~16–40 MB.
- PDF leak: react-native-pdf patch skips a duplicate `drawPdf` of the same path + page (`drawnKey`), `PdfViewer.native.tsx`
  memoizes `source`; pdfium held after open+close 2.5 / 0.9 MB (was 50–77 MB). Gauges-off dots bug fixed (02433a339).
- T287 `adoptDecoded`: an applied update keeps one copy of unchanged files (ext was 50 → 148 MB at the swap).
- Salmon run table 20 → 8 bytes a run: 15.8 → 6.3 MB, 0 differences on r-5a5999c94588; a run or chain over 16 bits is
  refused on decode. Owner 11-05 ("16mb seems like a lot … easy wins"): 6.3 MB is fine — salmon stays decoded at map load.
- 84ef47b: one SQLite handle per file, `closeIdle(ms)` (trim closes those idle 60 s; an update closes the replaced set's
  ~14); panel cache per `WaterSource` (WeakMap); `statusOf` holds the 2 newest keys; the rule book reuses `synopsis-open.pdf`.
- Checked, not changed: MapLibre's ambient cache is DISK (no RAM win); salmonMemo is tiny.

## Where it stands
- Native heap (map + SQLite + Hermes) is the whole story; Java is small. Conditions/Salmon are the peak. 2026-11-08 gate 2:
  Conditions 396 (native 217), after CRITICAL trim 364 MB; no growth across 32 tab switches.
- Conditions' ~100 MB native over a water page: heapprofd sees ~28 MB live growth (Hermes ~12, MapLibre ~11), JS externals
  +11 MB; the rest is freed MapLibre memory the allocator keeps. No app-side fix found that is not a visual/behaviour change.
- OpenGL vs Vulkan: 5–25 MB apart on the emulator (Graphics reads 0 there: host GPU). `nativeVariant: "vulkan"`
  (apps/mobile/app.json) was PROVISIONAL from the N1 spike, never judged on a phone; the SIGSEGV makes OpenGL the first try.
- Round 7 (runs `app/tools/testbed/out/runs/t360-{base3,decay2}`): base3 (t512lean APK) peak Salmon **379** / 206 native;
  decay2 (HEAD 229c464de + `mallopt(M_DECAY_TIME, 1)`) **314** / 164. Not a clean A/B: decay2 skipped the rule book
  (~33 MB) and is a newer app; net ~−10 MB at Conditions, ~−30 MB at Salmon/after-trim, inside noise for one sample.

## Work (left)
1. Decay A/B: requeue `t360-nodecay` (same worktree, decay off). Patch: `app/tools/testbed/out/t360/t360-decay.patch`
   (also worktree `../bcfr-t360`); NOT committed, NOT in build 22.
2. Real phone: GPU memory, and Vulkan → OpenGL on that phone (compare memory and N1's pan budget, p95 ≤ ~20 ms).
3. Test-bed: on HEAD a search result opens the water on its MAP view, so the memory scenario's rule-book step needs a
   tap on Regulations first; the Salmon step taps `regs-paint-salmon` (the fishery bar shows only when salmon is offered);
   check "one viewer per trace" (the second PDF open's shot + its `drawPdf` lines). Build test-bed APKs from a clean worktree.
4. (3) of round 7: the Cultus Map view said "The parts of this water are not available" (HEAD 229c464de) — for the T517 lane to check.

Tools (on `TESTBED_AVD=n1_pixel`: the kept default takes no clean app, T1433): `run.mjs memory` / `run.mjs heapprof` (`heapprof.py`), `[heap]` probe in test-bed builds (apps/mobile/index.js),
`session.sh --opengl`; emulator `n1_pixel`, heavy jobs via `scripts/heavy.sh`.

## Acceptance
Keep decay only if decay2 beats t360-nodecay by more than noise and pan frame time is unchanged; real-phone numbers and
the Vulkan/OpenGL result recorded here.

## Ledger detail (moved out of the ledger row, T540, 2026-11-22)
11-09: idle/replaced SQLite closed, per-source panel cache, status index capped, rule-book copy reused; peak 379 MB (old APK) / 314 MB (HEAD+decay, not clean A/B); left: decay A/B rerun (t360-nodecay), real-phone GPU + Vulkan/OpenGL

## Merged in 2026-12-04 (T1412)

### T740 — The map kept under a water's page costs memory (iPhone measured, Android not paired) (from T740-kept-map-memory-with-page-up.md)
Status was OPEN (owner 2026-11-17 ~15:11: "After 0.8.0 (Recommended)"; 2026-11-18 put on the 0.8.1 list ("All these fixes can go in 0.8.1"), not built in 0.8.1 to 0.8.3). Commits: none. First step: one like-for-like measure; the fix may be small.
Source: iOS chat's memory scenario, 2026-11-14 (written in T725, fd045cd3c), after T717 (6c4547b13: the browse map is kept
mounted, hidden, under a water's page so Back shows it at once).
Measured (iPhone 17 simulator, build 081d93f90 against baseline 8ba815a23): a water's page up (Cultus) 279 MB against
230 / 213 MB (+49 to +66 MB); peak (rule book opened a second time over a page) 389 MB against 274 MB; with a page up,
closing the rule book frees about 10 MB (348 -> 338; 389 -> 343) where the baseline freed about 50 MB; leaving the page
drops to 158 MB, so about 180 MB is held while a page is up after the book was opened. Not like for like: the new build
carries every change since the baseline; two baseline runs differed by up to 40 MB on one step; the simulator's
memory-warning trim frees nothing in either build. Android (build 32 verify lane, emulator): only after T717, no pair:
354-411 MB with a page up over 15 Conditions repeats, 332-404 MB over 15 Map repeats, level, no climb; T717 lane's own
estimate of the kept map 10-25 MB.
Left:
1. One like-for-like pair on each platform: the same build with the kept map off by a test-bed flag (not a shipped
   setting) against on: page up, rule book open, rule book closed, page left.
2. If the kept map is the cost: while hidden, drop what is cheap to get back (tile cache, off-screen sources; MapLibre
   has a low-memory call on both platforms) and keep the camera and colouring; re-run T717's `back-flash`: 0 flash frames must hold.
3. The rule book over a mounted map (389 MB peak, 10 MB freed on close) may be a second thing: say what holds it (the PDF
   view kept alive, or the map under it) and whether closing the book should release it.
4. A memory line in the test bed that fails when a page up costs more than an agreed figure over the map alone.
Acceptance: the pair's numbers here for both platforms; a page up costs no more than about 25 MB over the map alone on
either platform (or the reason and the owner's call); `back-flash` still 0 flash frames.
Owner line, answered (verbatim form):
- [x] 2026-11-17 — Kept-map memory: when? → "After 0.8.0 (Recommended)" (2026-11-17).
