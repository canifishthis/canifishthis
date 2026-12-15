# Restart page: store shots + store video for 0.12.0 (T1567), 2026-12-15

## Where things are
- Worktree /Users/dawson.horvath/dev/personal/wt-store-shots, branch chore/store-shots-0.12.0-main (on main), PR #948 OPEN, auto-merge OFF.
  Old branch chore/store-shots-0.12.0: deleted (local + origin).
- Play: owner picked the 8 phone frames (sent in chat). The video is done and sent (run 9, 29.45 s, ends on the boot coho). Owner, verbatim: "veddar is good for video".
- Owner 2026-12-15, verbatim: "One set: wait for iPhone". #948's CI fails pipeline/tests/test_store_push_pictures.py: the committed
  docs/app-integration/store/graphics/store/light/<target>/ folders must equal store-shots.json's list, for every target.
- The T1592 Vedder save-window throw belongs to the rc.5 chat (C6); its lane owns the ticket file. corridor-window scenario stays in #948.

## What is left (in order)
Done 12-15: hold over (C6); iPhone scenes run whole (d0a3f20e0: addSpot parking, credits read-then-tap, waitSaved, clearSaves, ios
crops); all 4 targets framed (32 images in docs/app-integration/store/graphics/phone/light/, NOT yet in store/light, NOT committed).
Owner answers on the App Store set, verbatim, recorded in T1567 (ff37ca400): frame 8 "A: iPhone finished (Recommended)"; frame 6
"B: Fix first" -> T1596 (iPhone spot: no name label, small mark and P); frame 2 "A: Find out first (Recommended)" -> T1597
(iPhone Cowichan list stops after Yellow perch; Android had White sturgeon + Crayfish). iPhone data = r-cfb8e97ccdb7 (sim container);
an Opus agent was tracing T1597 (data vs iPhone render).
1. T1597 result: if an iPhone bug, fix (angler-facing, independent review) and re-shoot 18 on iPhone; if data, tell the owner.
2. T1596: fix iPhone spot label/marks (ui-change skill, match Android), re-shoot 07-spot-map on iPhone (STORE_SCENES=07).
3. Re-frame; copy the 8 frames into every docs/app-integration/store/graphics/store/light/<target>/; test_store_push_pictures.py 7 -> 8.
4. CI green, then merge #948 (auto-merge OFF; re-review only large new iOS parts).
5. Cleanup: worktree (after git status), $TMPDIR scratch, worktree data/release/LATEST copy (old branch already deleted); done message
   to "Agent wrap-up and cleanup".

## Rules that bit this chat
- n1_pixel_b jobs pass TESTBED_AVD=n1_pixel_b TESTBED_MAPBOX_AVD=n1_pixel_b HEAVY_LOCK=$HOME/.claude/heavy-job-4.lock (without the middle
  one session.sh uninstalls the app and wipes other lanes' data).
- Commit messages may not name a ticket that has no ticket file on the branch.
- `vitest run tools` locally: 11 files fail to load because the worktree's data/release/LATEST names a release not present; CI is fine.
