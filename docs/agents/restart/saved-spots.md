# Restart: the saved-spot chat (0.11.0: T1317, T1315, T1334, T1197, T1115)

Lead on Opus; lanes on disjoint files (at most 3-4), Sonnet for UI, Opus for anything that changes the stored spot,
with an independent review before every merge. The design and the owner's picks are the tickets' `## Owner` blocks
and pictures (`T1317-shots/`, `T1315-shots/`, `T1334-shots/`, `T976-shots/`). Not in scope: T1095 (the catch log).

## State
- Step 1 merged: #479 (pick lights the whole water), #480 (the stored spot + visits, conversion, folders store).
- Steps 2 and 4 built, each independently reviewed, every finding fixed; three local branches, worktrees under
  `~/dev/personal/wt-spots-*` (never the scratchpad: a reboot wipes /private/tmp). Merge in this order:
  1. `feat/T1317-visit-readings` (wt-spots-readings): hourly rain/wind/flow (flow only inside the feed's 72 h),
     daily cloud/pressure, empty hours kept for a refresh to fill (`spotWantsRefresh`, App.tsx), `visitReadings`.
  2. `feat/T1315-add-flow` (wt-spots-add): Add is its own page in three steps; Enter coordinates; a point must pick
     its water before step 2; saved spots nearest first; `LOCATION_WHILE_OPEN` on every location line + the iOS ask;
     `rail.addVisit(id)` (step 3 for that spot, back returns to the spot page).
  3. `feat/T1317-spot-pages` (wt-spots-pages): SpotPage + VisitPage (a back layer in SpotHost), core `visitTable`
     fed by `visitReadings`, the LegendRamp summary, ⋯ Move / Share / Report (spot id only) / Delete; it already
     MERGES 1 and 2 and holds the join-up (Shell wiring, SpotCapture / SpotScreen / useAddVisit deleted).
- Each needs `scripts/before_pr.sh --title …` PASS (heavy: queue behind other chats' gates, never 3 heavy jobs),
  then PR + auto-merge. Branch 3's PR shows 1 and 2's commits until they land; merge `origin/main` in after each.

## Left (order)
1. The three PRs above.
2. "Skip: spot only": the store refuses a spot with no visit (`model.ts`, `put`/`patch`); the owner picked a design
   with the button, so make a visit-less spot valid (Opus + review: reader, list card, pins, likeness, spot page
   "Visits · 0"), then add the button to step 3.
3. Folders on the Spots list (T1334, picture `T1334-shots/list-A.png`): folder rows on top, a folder page with ⋯
   Rename / Move spots in / Delete (its spots go to "Not in a folder").
4. Step 5: one APK, the T603 test bed (its scenarios still walk the old 4-step capture: rewrite them), every phone
   check (Android + iPhone, light/dark, largest text; location refused / While Using / offline; coordinates in both
   formats; 1, 3, 20 visits; folders after a restart and a backup restore; T674, T310, T836, T970, T976, T723).
   The upgrade: Play's universal APK of 0.10.0 (versionCode 46) comes from the androidpublisher `generatedApks`
   API with the service account in `~/.canifishthis`; the 0.11.0 installed over it must also be Play-signed (upload
   the AAB to Internal, download its universal APK). Make spots in 0.10.0 (3 visits, parking, photos, backdated).
- Owner looks still owed (pictures first, then a question): the "next few days" row draws the forecast-row tiles by
  likeness only (no weather icon / temperature as in page-A.png); "Flow that day" sits in the source fold.
Worktrees need `.venv` linked to the main checkout's (a parity test calls it) and `pnpm -C app install`.
