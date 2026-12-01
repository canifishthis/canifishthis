# Restart: the saved-spot chat (0.11.0: T1317, T1315, T1334, T1197, T1115)

Lead on Opus; lanes on disjoint files (at most 3-4), Sonnet for UI, Opus for anything that changes the stored spot,
with an independent review before every merge. The design and the owner's picks are the tickets' `## Owner` blocks
and pictures (`T1317-shots/`, `T1315-shots/`, `T1334-shots/`, `T976-shots/`). Not in scope: T1095 (the catch log).

## State
- Merged: #479, #480 (stored spot + visits, folders store), #488 (visit readings), #491 (the 3-step add page, T1315),
  #496 (spot page + visit page, join-up, "Skip: spot only", the test bed walking the new pages; T1317, T1197).
- #498 (5a400573d, T1334): folders on the Spots list: folder rows, a folder page with ⋯ Rename / Move spots in /
  Delete, long-press Move. Every saved-spot worktree is removed; start new ones from `origin/main`.
- The test bed scenarios (saved-spots, spots, pan, photo-zoom, explore, flows, iOS keyboard / build36 / modal-back /
  t836 / audit-fixes) are rewritten for the new pages and reviewed, but NEVER RUN: step 5 runs them first.

## Left (order)
1. NOW (no batch APK yet): make the rewritten test bed pass on an emulator with a debug build from main (heavy:
   `scripts/heavy.sh`, 2 heavy jobs at most, never 3). Expect first-run fixes: the pin tap logs where the map top
   came from. Scenarios: saved-spots, spots (with a "Skip: spot only" spot), pan, photo-zoom, explore.
2. THE BATCH APK WAITS: owner 2026-11-30, 0.11.0 holds for all the T1296 depth work ("Hold for everything"). Build it
   only after T1296 is done and the staging data release is out, and it must carry `feat/T1296-depth-z8`. It also
   waits for the 13 "Safety + polish" tickets the owner added to 0.11.0: app (T1344, T1321, T1350, T1342, T1347,
   T1349, T1305, T1311, T1313, T1314, T1323) and data (T1340, T1325), built by new chats that say when theirs are
   merged; and for the "0.11 data fixes" chat's ticket on possibly-private launches and camping on every water in
   its park (schema, export, one Info line). The coordinator chat holds the full list: ask it before building.
   Some touch the map and the conditions card: keep the scenarios in step (update what they change, then rerun).
   Then:
   the T1310 device run (`bg-update-minimized` once on the batch build, its ticket's "Left" has the command), and
   every phone check (Android + iPhone, light/dark, largest text; location refused / While Using / offline;
   coordinates in both formats; 0, 1, 3, 20 visits; folders after a restart and a backup restore, an unreadable
   folders file; T674, T310, T836, T970, T976, T723). The folder name form at large text needs a look. No folder
   screenshots exist yet (the dev web build does not boot here): take them on the phone.
   The upgrade: Play's universal APK of 0.10.0 comes from the androidpublisher `generatedApks` API with the service
   account in `~/.canifishthis`; the 0.11.0 installed over it must also be Play-signed (upload the AAB to Internal,
   download its universal APK). Make spots in 0.10.0 (3 visits, parking, photos, backdated).
3. Owner looks still owed (pictures first, then ONE question as whole options): the "next few days" row draws the
   forecast-row tiles by likeness only (no weather icon / temperature as in page-A.png); "Flow that day" sits in
   the source fold; folders depart from list-A.png (PageFrame header, no menu icons, no row thumbnails).
4. Tickets T1317, T1315, T1197, T1334 (#498 5a400573d) to DONE after the phone checks, with their merge commits.
Worktrees need `.venv` linked to the main checkout's (a parity test calls it) and `pnpm -C app install`.
