# Restart: the saved-spot chat (0.11.0: T1317, T1315, T1334, T1197, T1115)

Lead on Opus; lanes on disjoint files (at most 3-4), Sonnet for UI, Opus for anything that changes the stored spot,
with an independent review before every merge. The design and the owner's picks are the tickets' `## Owner` blocks
and pictures (`T1317-shots/`, `T1315-shots/`, `T1334-shots/`, `T976-shots/`). Not in scope: T1095 (the catch log).

## State
- Merged: #479, #480 (stored spot + visits, folders store), #488 (visit readings), #491 (the 3-step add page, T1315),
  #496 (spot page + visit page, join-up, "Skip: spot only", the test bed walking the new pages; T1317, T1197).
- #498 (T1334 folders on the Spots list: folder rows, a folder page with ⋯ Rename / Move spots in / Delete, long-press
  Move; reviewed twice, before_pr PASS): in the merge queue (worktree `~/dev/personal/wt-spots-folders`).
- The test bed scenarios (saved-spots, spots, pan, photo-zoom, explore, flows, iOS keyboard / build36 / modal-back /
  t836 / audit-fixes) are rewritten for the new pages and reviewed, but NEVER RUN: step 5 runs them first.

## Left (order)
1. #498 lands (if the queue drops it, merge `origin/main` in and re-enqueue: a stacked PR is refused while its base
   is still queued).
2. Step 5: one APK for the whole 0.11.0 batch, then the test bed (expect first-run fixes: the pin tap logs where the
   map top came from), then every phone check (Android + iPhone, light/dark, largest text; location refused / While
   Using / offline; coordinates in both formats; 1, 3, 20 visits; a spot with 0 visits; folders after a restart and
   a backup restore, an unreadable folders file; T674, T310, T836, T970, T976, T723). The folder name form's
   KeyboardAvoidingView at large text needs a look (reviewer nit). No screenshots of folders exist yet: the dev web
   build does not boot here; take them on the phone.
   The upgrade: Play's universal APK of 0.10.0 (versionCode 46) comes from the androidpublisher `generatedApks`
   API with the service account in `~/.canifishthis`; the 0.11.0 installed over it must also be Play-signed (upload
   the AAB to Internal, download its universal APK). Make spots in 0.10.0 (3 visits, parking, photos, backdated).
3. Owner looks still owed (pictures first, then ONE question as whole options): the "next few days" row draws the
   forecast-row tiles by likeness only (no weather icon / temperature as in page-A.png); "Flow that day" sits in
   the source fold; folders depart from list-A.png (PageFrame header, no menu icons, no row thumbnails).
4. Tickets T1317, T1315, T1197, T1334 to DONE after the phone checks, with their merge commits.
Worktrees need `.venv` linked to the main checkout's (a parity test calls it) and `pnpm -C app install`.
