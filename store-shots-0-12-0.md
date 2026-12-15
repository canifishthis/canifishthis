# Restart page: store shots + store video for 0.12.0 (T1567), 2026-12-15

## Where things are
- Worktree /Users/dawson.horvath/dev/personal/wt-store-shots, branch chore/store-shots-0.12.0-main (on main), PR #948 OPEN, auto-merge OFF.
  Old branch chore/store-shots-0.12.0 (on release/0.12.0) is superseded: delete it (local + origin) once #948 merges.
- Play: owner picked the 8 phone frames (sent in chat). The video is done and sent (run 9, 29.45 s, ends on the boot coho). Owner, verbatim: "veddar is good for video".
- Owner 2026-12-15, verbatim: "One set: wait for iPhone". #948's CI fails pipeline/tests/test_store_push_pictures.py: the committed
  docs/app-integration/store/graphics/store/light/<target>/ folders must equal store-shots.json's list, for every target.
- The T1592 Vedder save-window throw belongs to the rc.5 chat (C6); its lane owns the ticket file. corridor-window scenario stays in #948.

## What is left (in order)
1. Wait for "release hold over" from the rc.5 chat (C6). Nothing heavy, no emulator or simulator, until then.
2. iPhone scenes (scenarios-ios/store-shots.mjs on n1_iphone_mapbox, reinstall only, never erase): addSpot must pick parking (an iOS
   pickParking: wait for /^Where do you park/, tap a point in points, "Use this point"); scenes 23 (07-spot-map + 07-saved-spot),
   24-satellite, 25-offline-save; add `ios` crops (and iphone69/iphone63 where the frames are framed) to store-shots.json for every frame the
   Android set re-cropped. Run: scripts/heavy.sh … -- bash app/tools/testbed/session-ios.sh -- node app/tools/testbed/run-ios.mjs store-shots
   (STORE_SCENES=…). Check each raw picture by eye.
3. Frame all targets (node tools/store-shots.mjs --phone --theme light --no-shoot for each target), show the owner the App Store frames,
   then commit the 8 frames into every folder under docs/app-integration/store/graphics/store/light/ (play-phone, appstore-6.9/6.5/6.3);
   test_store_push_pictures.py has `len(want) == 7` and "7 screenshots": make them 8.
4. CI green, then merge #948 (independent review already done; re-review only the new iOS parts if they are large).
5. Cleanup: worktree (after git status), $TMPDIR scratch, data/release/LATEST copy in the worktree, the old branch; then a done message to
   "Agent wrap-up and cleanup".

## Rules that bit this chat
- n1_pixel_b jobs pass TESTBED_AVD=n1_pixel_b TESTBED_MAPBOX_AVD=n1_pixel_b HEAVY_LOCK=$HOME/.claude/heavy-job-4.lock (without the middle
  one session.sh uninstalls the app and wipes other lanes' data).
- Commit messages may not name a ticket that has no ticket file on the branch.
- `vitest run tools` locally: 11 files fail to load because the worktree's data/release/LATEST names a release not present; CI is fine.
