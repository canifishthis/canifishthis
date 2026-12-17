# T1567 — Store shots for Google Play, rebuilt for 0.12.0

Status: IN PROGRESS — the 8 Play phone frames picked and sent; the store video made (run 9) and sent; the owner looks at the video; App Store sets need the iOS scenes

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1567 | Store shots for Google Play, rebuilt for 0.12.0 | IN PROGRESS — phone capture re-run | | the owner picks the scenes (12 is retired; 0.12.0 features); hand him the 1080x1920 PNGs |

Release: this release
Affects: mobile app

Source: the 0.12.0-rc.3 release chat, 2026-12-14. Related: T704 (the one command), T1072 (the set), T1131 (the
hand-started workflow), T1189 (12-cond-change retired), T1433 (phone = Mapbox only).

## What happened
On 2026-12-14 `scripts/heavy.sh store-shots 30 -- node app/tools/store-shots/run.mjs` on release/0.12.0 (052509e51)
FAILED; nothing was delivered. Failed scenes: 01-map, 04-salmon, 06-search, 14-split-map ("zoomOut: the map did not
widen by 2x"); 05-runs (no "Info" tab: the tab names changed); 07-saved-spot (no `spot-when`); 11-cond-chart (no
`chart-model-CLEVER`); 12-cond-change (retired, T1189); 15-split-rules (the river has 0 parts). Last green ~11-24.

## The open question (owner)
The tool shoots the WEB export (MapLibre, headless Chrome). The phone app is Mapbox only and has features the web
never gets (spots, corridors, Parking). So web shots no longer look like the Play app. Options: (A) fix the web
scenes; (B) shoot on the Android emulator, as store-video does; (C) a mix. And which scenes for 0.12.0 (satellite,
offline satellite saves, the download bar, stamp lines).

## Found 2026-12-14: the way was already picked
T1421 (owner 2026-12-06, "A: Shoot from the phones") built the phone path on 12-07: the test-bed scenario
`store-shots` (app/tools/testbed/scenarios/store-shots.mjs, scene list in lib/store-shots.mjs) captures each scene from the
real Mapbox app into `docs/app-integration/store/graphics/raw-phone/and-<scene>.png` (+ frames.json with the credit row),
and `node app/tools/store-shots.mjs --phone` frames them. The rc.3 chat ran the older WEB command (`store-shots/run.mjs`),
which is why its scenes failed; that command is not the Play path any more. So the A-D question is not asked again.

## Work
1. The owner's pick (A-D) and the scene list.
2. Build it; the run passes its checks; 7 (2-8) PNGs at 1080x1920.
3. Hand the PNGs to the owner. Nothing is uploaded to Play unless he says so. No pictures in git.

## The store preview video too (T709/T715)
rc.3 chat 2026-12-14: the owner says this chat does all the store work, so the store video is here too (T709 was
postponed 11-25; the owner's "make it now" re-opens it). Its run on 052509e51 failed: "tap-text ... At my location not
found". The video's drive.mjs tapped "At my location" on the Spots list; since T1315 that is on the Add page. Fixed:
the video now adds its spot with the test bed's own `addAtMine` + `saveSpot`. Re-run on n1_pixel_b (5584, lock 4).

Owner 2026-12-14, verbatim: "then do the store video. make sure it is robust to changes so that if a change happens it is
fixed too. it should end with our swimming boot fish". Done:
- The end card is the boot screen's coho swimming, then the name and the line. `cohoSheet` (checks.mjs) reads frames, grid,
  frame size, loop and the light sheet from `packages/ui-native/src/coho.generated.ts` at each run, so a new fish is in the
  next video; a change of that file's shape fails `checks.test.ts` naming it. 3 s (most of the coho's 4 s loop).
- `checks.test.ts` (was a `node --test` .mjs nobody ran) is in the vitest logic tier: every PR runs the video's pure checks.
- One parking step for both store tools: `pickParking(x, y)` in scenarios/spots.mjs.
- Spot scene: the spot page with its parking and its next few days (owner's frame 6), not notes (moved to visits, T1317).
  Caption "Save your spots. / See their next few days." (listing: "a spot shows a coming-days panel").
- Stale checks found by running it: the mode buttons by `regs-paint-*` ids (their words changed); the map by the app's day
  chip and mode strip (Mapbox's own "Showing a Map" description changed); the rules page by its title, view and an
  open/closed answer (the SALMON (DFO) / GAME FISH blocks are rows on some waters only); the chart scene asks for the
  key's first row (the T1343 chart is taller; the gauge's name and the whole key no longer fit one screen).
- Runs 2026-12-14: 1 failed at the map check, 2 passed scenes 1-3 and failed at the chart, 3 stopped for the rc.4
  release hold. 4 passed (29.5 s) but the conditions caption covered the chart: moved to the header (capY 0.17), and
  `captionSpan` now ties the screen checks to each caption's place (a subject under its caption fails the run). 5 passed
  but the drag's fling left the gauge's name half under the header ("Crossing"); the check now wants the name at the
  height it had before the scroll. 6 and 7 failed it both ways (name cut; key pushed off): with the name whole the key
  only fits a 26 px band, so the check wants the chart down to its dates (`chart-hint`), not its key. 8 passed every
  check but cut to 35 s (three on-camera corrections at ~2 s a screen read). 9: the drag is REHEARSED off camera, its
  fling measured (79 px of 1012) and the scene's one drag shortened by it, at the same speed: passed, 29.45 s, sent
  to the owner (nothing uploaded). The Conditions tab shows ~0.25 s of blank page as it opens (runs 4, 5, 9 alike): the
  app's own first draw, not the tool.
- On the Vedder. Owner 2026-12-14, verbatim: "veddar is good for video".

## One set: the App Store waits for the iPhone scenes (owner 2026-12-15)
PR #948's CI (`pipeline/tests/test_store_push_pictures.py`) wants the committed store folders to match
`store-shots.json` for every target; the new 8 frames exist for Play only. Asked: Play now and iOS later, one set after
the iPhone scenes, or tools only. Owner 2026-12-15, verbatim answer: "One set: wait for iPhone". So: build the iPhone
scenes for 23-spot-parking and 24-satellite-offline (n1_iphone_mapbox, reinstall only, after the rc.5 hold), shoot all
targets, commit the 8 frames to every folder of `docs/app-integration/store/graphics/store/light/`, then merge.
- The rc.3 chat's Vedder save-window question: the `corridor-window` scenario (corridor-save.mjs) answered it, the
  outline throws: T1592, number sent to the release chat.

## Owner's picks (2026-12-14, after the first phone set, verbatim answers)
- Frame 4 shows a closed-all-year Chilliwack section; what should it show? → "An open section (Recommended)".
- An 8th frame for 0.12.0? → "Satellite + offline save (Recommended)": the satellite map, with the save-for-offline step
  (the download bar) under it.
Claude's own fixes from the same look (faults, not picks): frame 1 status bar not pinned (12:42); frame 3 chart crop
cut half-way; frame 5 runs crop mostly the credits row; frame 6 Help scrolled to the Facts key, not Offline.

## Owner on the 8-frame set (2026-12-14, verbatim)
"no signal one should be a picture of a spot with a parking location (shown on map then the spot info (with next few
days) on bottom.. the offline part can be mentioned in satelltie one. finally can we use skeena for some maybe or nass or
something? or vancouver island ones. lower mainland is cheesey. the forecast one should show the bottom bar for change,
next 10 days too"
So: frame 6 becomes a spot with its parking (the map with both, then the spot's page with the next few days); offline is
said in frame 8's words only; scenes move off the Lower Mainland (Skeena, Nass, Vancouver Island); frame 3's lower part
keeps the day bar under the Change map.

Owner, a moment later, verbatim: "could still use some lower mainland ones but jsust want it to be diverse and headline
should be northern ones". So: frame 1 (the headline) is the Skeena; north 1, 4, 5, 8; Vancouver Island 2, 3, 6; the Lower
Mainland 7 (the Vedder search).

Owner, on the framed set, verbatim: "the where did i park needs a more zooemd out better location." Frame 6's spot moved
from Cowichan Lake off Youbou (the lake filled the frame at 100 m) to the Stamp River at Stamp Falls park (still Vancouver
Island), its parking east on the park's land, the map at the 300 m scale.

## A test that catches UI changes that break the store scripts
Owner 2026-12-14, verbatim: "can we have tests that make sure if ui gets changed that will efffect shots the agent will know
to update the shots script?". Built: `app/tools/store-shots/hooks.test.ts` (logic tier, every PR). It reads every test id,
tab name and button word out of the store scripts (phone store-shots scene list + scenario, store-video drive/checks, the
shared test-bed steps they call, the Maestro flows they run) and finds each in the app's source; a miss fails naming the
hook and the script. Proved: renaming `map-credits-fold` in MapCredits.tsx fails it, naming scenarios/store-shots.mjs.
KNOWN_BROKEN held `spot-added` until the video's spot scene was redone; it is empty now and fails when an entry goes
stale. Widened 12-14: words read off the screen too (`n.desc === '…'`, `/…/.test(n.text)`, `/…/.test(t)`), which found
the video's renamed mode buttons and spots.mjs's old no-gauge sentence (T1343 words), both fixed. The ui-change skill's proof list names the test. It does not catch a screen that
still has its ids but looks different (the credits fold of T1497 was one): only a run on the emulator shows that.

## Owner on the App Store set (2026-12-15, verbatim answers)
- Frame 8 save bar (iPhone shows the save finished; Android showed it mid-way) → "A: iPhone finished (Recommended)".
- Frame 6 on iPhone (spot has no name label, small marks) → "B: Fix first": T1596; the App Store frame 6 waits for it.
- Frame 2 on iPhone (no White sturgeon / Crayfish rows) → "A: Find out first (Recommended)": T1597, before the App
  Store set is committed.
  Found: no bug (T1597 dropped). T1596 fixed (a67697e12); frame 6 re-shot on iPhone.
- The whole set (8 frames, Play + App Store 6.9/6.5/6.3), commit and merge #948? → "A: Commit and merge (Recommended)".

Severity: low (store listing). Model: Opus. Size: M. Owner: yes (the pick, and he looks at the set).
