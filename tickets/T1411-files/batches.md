# T1411: the 0.12.0 batches, one lane each (owner 2026-12-07)

The owner's words: "we want to scope for credits here"; "group steps better too so we avoid pr churn"; "make sure
agent know they could end without a pr and other chats could pick it up to since we are doing bigger prs". This page is
the brief for every 0.12.0 lane. The list of what is in 0.12.0 and what waits for 0.12.1 is T1411 "Scope split".

## How a batch is worked (every lane, every chat)
- **One branch per batch, one PR per batch.** The branch names are below (`b012/<n>-<slug>`). The PR opens only when the
  whole batch is done and proved. A batch that grows past one review's reach may split at a ticket boundary into two
  PRs. Say so in the state file.
- **The pushed branch is the claim.** Before you start, run `git ls-remote --heads origin 'b012/*'` and
  `gh pr list --search b012`. If the branch exists, continue it; never start a second one. If its state file says
  "Taken by" with a time under 2 hours old, another chat is on it: pick another batch.
- **The state file is the handoff:** `tickets/T1411-files/state-b<n>.md`, on the batch branch only. It is short. It
  carries the date and time (read the clock), "Taken by" (chat or lane name), the tickets done with their commit,
  the ticket in hand and its next step, the proof still owed, and any trap found. Rewrite it; do not append a diary.
- **Ending without a PR is normal.** Before you stop (context long, credits, a blocker): commit, update the state file,
  push. Clear "Taken by" and say where to pick up. You may remove the worktree; the branch is the work. No PR is
  needed for the handoff, and no restart-page PR either.
- **Picking one up:** run `git worktree add ../wt-b012-<n> origin/b012/<n>-<slug>`, then `scripts/worktree-setup.sh`.
  Merge `origin/main` in. Read the state file, then only the tickets it names next. Do not re-read the done ones.
- **Push after every ticket**, so a lost chat loses one ticket at most. On the branch, a ticket's Status says
  `IN PROGRESS (b012/<n>)`; main keeps OPEN until the PR merges.
- **Context:** read this block, the state file and the ticket in hand. Use `graphify query` for "where is X". Do not
  read AGENTS.md whole; its rules reach you through the hooks and `before_pr.sh`. Write short reports: what changed,
  proof, what's next.
- **When the batch is done:** run the self-check (AGENTS W46), get one independent review (Opus), and delete the state
  file in the last commit. Then `scripts/before_pr.sh --enqueue` (never `gh pr merge --auto`). Merges go through the
  queue without waiting for the owner when nothing new needs his pick (memory "approved items merge while away").
- **Disjoint files:** a lane touches only its own folders below. If it must touch another batch's file, it keeps the
  edit small and says so in the state file and the PR.

## Order
1, 5a and 5b run beside each other. 3 starts after 1 merges (T1060 wraps every screen). 2 runs beside 3, as each owns
different files. 4's pipeline half runs any time after #669/#670 land; its app half goes after 3 merges. 6 goes last,
just before the cut. At most 3-4 lanes at once.

## Batch 1: app crashes (`b012/1-crashes`)
- Tickets: T1060 (M), T1093, T1123, T1282, T1381, T1375. Model: Sonnet.
- Folders: `app/apps/mobile/src`, `app/packages/ui/src/crashReport.ts`, the screen roots in `app/packages/ui-native/src`
  (Shell and each screen's top component only), the web map worker for T1375.
- Gates: T1282's safe default. If it becomes "off", ask the owner first (a privacy call). T1381 is reproduced first.
- Proof: a test per crash kind; T1060 shows a screen that throws, then its error view, on one phone. The crash-kind
  counts are read after the release (T1374's crawler).
- Done: all six closed, or a reason written in the ticket.

## Batch 2: small UI (`b012/2-small-ui`; `ui` agent type)
- Tickets: T1377, T1111, T552's rest, T1148's rest (the cache read on both kept phones, T1122's table). Already in
  flight elsewhere: #694, #695, the spot page (T1379/T1403), T1292, T1458. Leave those. Model: Sonnet.
- Folders: `app/packages/ui-native/src` screens other than the map (search, More, Help, the spot page), `app/packages/core/src/menu`,
  `app/packages/core/src/imagery.ts` words only.
- Gates: any new look comes as pictures, web first, and waits for the owner's pick (memory "proposals web first").
  T1377 and T1111 copy looks that already exist and need no pick.
- Proof: both engines (web MapLibre, phone Mapbox); emulator shots in the PR.
- Done: closed or a reason written in the ticket.

## Batch 3: map and satellite (`b012/3-map-satellite`)
- Tickets: T1378 (M; pick A, a switch on every map), T1264, T1091 with T1104, T733, T1303 (measure on a device first;
  a waiting colour is a look, so pictures first). T1266 is in flight in `wt-T1266a`: finish it here if it has not
  merged. Model: Sonnet.
- Folders: `app/packages/map`, `app/packages/core/src/layers.ts`, `app/packages/ui-native/src/LayersSheet.tsx`,
  `MapScreen.tsx`, the spot location picker.
- Rule: corridors and Parking stay phone-only. The web shows no corridor (`map-props-gate.test.ts`).
- Proof: both engines; T1378 shows the switch on every map and the spot picker on both phones.

## Batch 4: one tile rebuild (`b012/4-tiles`; after #669/#670)
- Tickets: T1440, T1441, T1442, T1444, T1394's label points, then T1443, T1445, T1446, T1447 (order in T1324). Model:
  Opus, because a hide flag or a dropped polygon can change what an angler sees.
- Folders: `pipeline/deliver/tiles`, the basemap and atlas builds. The app half (T1443's picture layer, T1445's
  decoding, T1447's patch download) goes in `app/packages/map` and the tile server, after batch 3 merges.
- Heavy jobs go through `scripts/heavy.sh`. Never replace the tiles folder (memory "tiles dir holds basemap"). The
  basemap change needs `--accept-basemap` (T1448).
- Proof: the size before and after (target 212 MB of tiles); side-build checks; same-place pictures on web and both
  phones; offline in airplane mode.

- **Extended (owner 2026-12-08): "a single agent will do it and then send in a single pr".** Batch 4 also takes the
  step 5 tail and the triaged tester feedback, after the tile chain, as a `ui` part (load the ui-change skill):
  T1403 items 1-3; Help's ZOOM_LINE on wide web windows (T1292); T1458 web pictures, pick, build; the step 5 phone
  pictures (T1075, T1407, T1292, T1380) in one emulator run; T1426 items 1-5 and T1427 items 1-2 (his triage answers
  are in their `## Owner`). Not here: T733 (0.12.1 candidate), T1380's highlight box and T1100 item 3 (later).
  The PR may split at the tiles / UI boundary if one review cannot hold it; say so in the state file.

## Batch 5a: release scripts (`b012/5a-release`)
- Tickets: T1276 (M, Opus: a closure could be hidden), T1064, T1393, T1147, T1226, T1230, T1253, T1339, T1161, T1114.
  Model: Sonnet except T1276.
- Folders: `scripts/`, `pipeline/release.py`, `pipeline/deliver/release`, `app/packages/data/src/manifest.ts` (T1276),
  the App Store listing words (T1114).
- Proof: a test per ticket, mutation-proved where it guards something (AGENTS W46).

## Batch 5b: feeds worker and size budgets (`b012/5b-feeds`)
- Tickets: T1130, T1353, T1136. Model: Sonnet. Folders: `app/workers/feeds`, the size-budget files in `app/tools`.
- No production deploy: the feeds worker's production is the owner's (T1374 A7). Staging is allowed.

## Batch 6: naming and the data build (`b012/6-naming`; last, just before the cut)
- Tickets: T1196 first, then T1191 + T1425 (one composer), T1199, T883's rest (Python's `decided` list, in the same
  data build). Model: Opus.
- Gates: T1199's open park-naming question; T1425's proposal with pictures (the owner picks the words); the binding
  diff of the data build, shown to the owner before the cut.
- Last, after all of 0.12.0's changes: T1276's data-only release rehearsal on staging (owner 2026-12-08: "staging
  rehersal should be in batch 6 mybe after all changes"). A Claude chat may run it: staging only, never prod.
- Then the first rc (owner 2026-12-08: "we also want release to internal testing for apple and ios in end of batch 6
  with first rc tag"): tag `v0.12.0-rc.1`, upload it to Play internal testing and TestFlight internal testing ("yes it
  can upload to testflight internal right away"). Not to Play closed yet: "we want to test in internal first for a
  bit". The move to closed waits for his word.
- Folders: the pipeline naming and reach code, `app/packages/core/src` names and composer, search.
- Never run the parser or anything that calls `claude -p` (CLAUDE.md): give the owner the command instead.

## The cut (the owner's)
The phone pass (T1073, T1338, T1354, T1317), then T1414's cut list. Staging and production are his.
