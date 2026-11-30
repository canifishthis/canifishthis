# T1316 — After a data update everything follows the new release, with no app restart
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1316 | After a data update everything follows the new release, with no app restart | OPEN | 063312480 | Runs fixed + tested (feed asked per atlas drawn); left: run `release-follow` on the emulator (owner/heavy.sh), audit the other readers (depth, search, freshness page) |

Owner 2026-11-29 (Play Internal build 45): "the update was done but basically what happened is the add needed to be restarted then the new runs was there working. So we need to add a ticket for next release to properly refresh everything after an update happens etc.."
Seen at the 0.10.0 staging update: the data update finished, yet Runs said "Run timing is out of date for this map, so it isn't drawn." until the app was restarted. Likely (not yet proven): after the swap some readers still hold the old release; the run-timing pairing reads the map version the session started with (`packages/ui/src/runTiming.ts`, `i.tiles`), while the server's run timing is the new map's.
Work: 1. list everything that reads the release or the map version in a running app (the map's tiles and style, the stores, run timing's pairing and capture, the depth files, search, the freshness page, prewarm) and what each does when the update lands. 2. ONE signal "the release changed" that every one of them follows (one load path per screen), or an honest "Restart to finish" prompt if a part cannot follow live; never a wrong message. 3. the same on the web tab across a release (T1016).
Acceptance: a device-driver flow updates the data with the app open, then, with no restart, Runs draws, the map shows the new release, and More > Data names it.
Depends: T1310 (the download), T1016. Size: M. Owner: no. Default: n/a.

## Plan
Planned 2026-11-29 (read-only pass; nothing run). Owner: "this seems good" took the recommended answers: Q1 B, Q2 A, Q3 A.

**Likely cause (read from the code, not reproduced).** The release swap already works: `apply()` in `App.tsx` bumps `generation`, `useReleaseBoot` re-boots, and the map, the pairing and `drawnHandles` follow. The Runs feed does not. `httpRunTiming` (`packages/data/src/feed/runtiming.ts`) keeps its answer in `held` for an hour, the hook asks through `useAsync(..., "runtiming")` with a fixed key (`packages/ui/src/runTiming.ts:65`), and the phone reads it ahead in `prewarm.native.ts`. Facts read for the old atlas stay, then `useRunTiming` compares them with the new tiles' handles and says "out of date" (`runTiming.ts:119-120`). A restart builds a new source, which is why it clears. The ticket's first guess (the pairing reads the old tiles) looks wrong. The first test is written failing to confirm this; if it is the pairing, the PR says so. The salmon and in-season feeds have the same `held` pattern (`salmon.ts:42`, `inseason.ts:44`).

**Angler, before and after.** Before: after an update with the app open, Runs says "Run timing is out of date for this map, so it isn't drawn." until a restart. After: a short "Loading run timing for the new map…", then the runs draw on the new map; More > Data names the new release; a part that cannot follow live (only if the audit proves one) gets one honest "Restart to finish" line (Q1 B). Never old runs on the new map (Q2 A, so not C).

**Files (about 13)**
1. `app/packages/data/src/feed/runtiming.ts`: `latest()` drops `held` when the release in use no longer matches the facts it holds; a null is still never held.
2. `app/packages/data/src/feed/salmon.ts`, `inseason.ts`: the same rule if the audit shows they go stale; else a test only.
3. `app/packages/ui/src/runTiming.ts`: key the `useAsync` read by the release; "stale" only when the new read is still the wrong atlas.
4. `app/packages/ui-native/src/shell/useMapColouring.ts`: pass the one release id to `useRunTiming` and the other readers.
5. `app/packages/ui-native/src/shell/prewarm.native.ts`: read Runs ahead again for the new release.
6. `app/apps/mobile/src/App.tsx`: pass the one "release changed" value (manifest `data_release` + `generation`); feeds the restart line.
7. A "Restart to finish" line in `ui-native`, its sentence composed in `core/` (rule 25, 33), only if the audit finds a part that cannot follow live.
8. `app/tools/testbed/flows/` + `scenarios/`: the device-driver flow (Android only, Q3 A; iOS stays benched).
9. `app/MAP.md`: one line on the release-changed signal.
10. This ticket's row and status.
The audit (Work step 1) fills the list of readers: tiles and style, stores, run-timing pairing and capture, depth files, search, the freshness page, prewarm.

**Tests**
- `runtiming.test.ts`: a feed held for atlas A is asked again once the release is B; a failed read is shown and reported (W46); a null is never held.
- `runTiming.render.test.tsx`: a new release id goes feed → loading → feed, with no "stale" between.
- salmon / in-season feed tests: the same case if the audit says so.
- The restart sentence pinned as the whole string, if built.
- The device-driver flow (acceptance): update with the app open; with no restart, Runs draws, the map shows the new release, and More > Data names it. A heavy job: through `scripts/heavy.sh`; the builder takes the exact runner line from `app/tools/testbed/README.md` and puts it in the PR.
- Commands, from `app/` (unfiltered for the green run, A3):
  `rtk proxy pnpm exec vitest run packages/data/src/feed/runtiming.test.ts packages/ui/src/runTiming.render.test.tsx`
  `rtk proxy pnpm exec vitest run packages/data/src/feed/salmon.test.ts packages/data/src/feed/inseason.test.ts`
- Before the PR: `scripts/before_pr.sh --title "<title>"`; whole suites once at the end.

**Risks and how the plan avoids them**
- The cause is the pairing, not the held feed: the first test is written failing; the PR says which it was.
- Re-asking every render, or a held null: the re-ask hangs on the release id changing; the null rule keeps its test.
- The new map with old run timing colours wrong sections (P11): Runs draws only on a proven pair; until then nothing, with "Loading", never a wrong message (Q2 A).
- A silent fallback (W46): a failed read is shown and `reportFailure`d.
- The old release pruned while on screen (T418): only readers change, never `keepReplaced`.
- Native/web drift (34a): web keeps T1016's auto-refresh; platform pieces are `.web` / `.native` pairs; `pnpm platform` and `pnpm boundaries` run.
- Credits (A1): no parser or `claude` call; the emulator job runs once, through `heavy.sh`.

**Owner answers (recommended options, taken from "this seems good")**
- Q1 B: a quiet "Restart to finish" line only for a part that cannot follow, and only once the audit proves one.
- Q2 A: nothing drawn, one line "Loading run timing for the new map…", then the runs draw.
- Q3 A: an Android emulator flow only.

**Size and model.** M, about 13 files. Sonnet (app and tests; no regulation data, pipeline or release gate).

## Built
Run timing: `latest(handles)` re-asks when the held set is for another atlas; `useRunTiming` keys its read by the atlas drawn (loading, then the new set, never "out of date" between); prewarm re-reads per atlas. Salmon and in-season feeds are not bound to an atlas, so unchanged. Scenario `release-follow` written, NOT run. No "Restart to finish" line built: the audit of the remaining readers (depth, search, freshness page) was not done, so no part is proven unable to follow.
