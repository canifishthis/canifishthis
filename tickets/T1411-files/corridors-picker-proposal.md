# T1411: the stretch picker, the Map tab card and the workflow: proposal (NOT BUILT, pictures still owed)

Owner 2026-12-06, verbatim:
- Part of it: "we should have the slider logic like eaple i sent where you can slide a thing along the river for start and end (it runs up and down it? then displays km x to y?"
- The water's Map tab card: "i dont like the layout of now with the save satellit. so muhch white space everywhere and the save satellite is kind of hidden idk... needs to play nice with more offlineline maps too"
- The workflow: "could we try to show to workflow of the corridors too. we relaly want to make sure we have a simple workflow with it."

Phones only (the web has no corridors, `app/tools/corridors-web.test.ts`). One combined question, whole options beside Today.

## The options (mocked on the phone build; the mock is branch `mock/T1411-picker-proposal`, NEVER TO BE MERGED)
- Today: a plain text row "Save satellite for offline" under the parts; "Part of it" then tap the two ends on the map.
- A (recommended): one bordered "Offline maps for this water" row (with "Satellite: not saved") in a tighter card. It opens a window listing what is saved for this water (Stop / Remove there) and the km slider (two square handles, "From x km to y km", the river from Mouth to Top; full range is the whole river, so no Whole/Part toggle), then Standard / Close-up with the live pictures, Download. More > Offline maps groups saved items by water.
- B: a save button on the map rail; the card is tightened; pressing it swaps the card for a slider panel (Cancel / Next), then the detail window. Offline maps as today.
- C: least change: the row kept but a visible bordered button; Whole river / Part of it stays, Part of it shows the slider in the same window; the satellite rows move to the top of More > Offline maps.
- The mock's lit stretch snaps to whole parts; a build would cut the river's line at the km.

## Taps (counted from the mock's screens; each frame's tap leads to the next)
- Whole river, Standard: Today 2, A 2, B 3, C 2.
- Part, Close-up: Today 6 (Save, Part of it, 2 ends, Close-up, Download), A 5 (open, 2 handles, Close-up, Download), B 6, C 6.
- Remove it later: A 2 (open the window, Remove); the others 3 (More, Offline maps, Remove).
- Strip frames per option: card, window or picker, downloading (card key), where it is listed, the map offline, removed.

## Pictures still owed (none made yet)
Nothing was captured: the device jobs were still queued behind other lanes. To make them (owner/next chat, through heavy.sh, never enqueue twice):
`HEAVY_LOCK=$HOME/.claude/heavy-job-3.lock scripts/heavy.sh testbed-T1411-mock 30 -- bash app/tools/testbed/session.sh --build --max-min 90 -- node app/tools/testbed/run.mjs corridor-proposal --no-r2 --keep-going --out <dir>`
from the mock worktree (branch above; kept AVD n1_pixel_mapbox, reinstall only). It writes `T1411-prop-<look>-{card,window,picker,offline,wf-*}-{light,dark}.png` for Today, A, B, C. Then compose `corridors-picker-proposal.png` (columns Today, A, B, C, labelled with the tap counts) plus one strip PNG per option, and ask the question in a dialog.

## Owner answer 2026-12-06 (dialog, after `T1411-picker-options.png`, A 5 taps / B 6 / C 6)
"We want to set the from x to y with visual on map. Look at original reference again" — none of A-C picked. The from-x-to-y choice must be seen ON THE MAP (the stretch drawn on the river as the ends move), as in the original reference (`docs/app-integration/T1108-files/`). A new proposal with pictures and a workflow strip comes before any build.

## Round 2 (2026-12-06): the stretch on the map
Mock branch `mock/T1411-picker-proposal` (local, `~/dev/personal/wt-T1411-corr-mock`); the reference is
`tickets/T1155-files/offline-satellite-ui-spec` (two rings on the river, "a → b km"). Picture: `corridors-picker-v2.png`
(Mamquam River; Android strip + iPhone key screen). Every option draws the stretch on the river (grey outside, bold
inside), shows "From x km to y km" and "n km of N km" under the map, starts at the whole river, then Standard /
Close-up with sizes and Download. A drag the two rings on the river; B slide two ends on a bar, rings follow; C tap the
river twice. Each 5 steps (4 with Standard, 2 for the whole river). Not shown: real drags, snapping, the saved state.

## Owner answer 2026-12-06, round 2 (dialog, after `corridors-picker-v2.png`)
"I like A drag the rings but also the closeup/ lower res toggles need example images" — A is picked: drag the two
rings on the river. The Standard / Close-up choice must show an example picture of each (what the map looks like at
that detail) before he picks how that looks.

## Round 3 (2026-12-06): the Standard / Close-up example pictures
Mock branch `mock/T1411-picker-proposal` (never merged; the sheet `tickets/T1411-files/corridors-detail-examples.png`
lives on that branch only, kept out of main for the pictures budget). Every example is live Mapbox satellite of the
SAME spot at the SAME zoom (14), drawn only from the tiles that detail saves (Standard to tile zoom 13, Close-up to 15).
Today (#646): two small pictures of different places at zooms 12 and 14. A two square pictures side by side, each
picture is the button; B one large picture under a Standard / Close-up switch; C full-width rows with a picture and a
line. Mamquam sizes: Standard about 22.6 MB, Close-up about 152.2 MB.

## Owner answer 2026-12-06, round 3 (dialog, after `corridors-detail-examples.png`)
"A: Side by side (Recommended)" — build A inside the ring picker: two square pictures of the same spot at the same
zoom, side by side; each picture is the choice; its size under it.

## Built (2026-12-06, PR feat/T1411-corridor-rings): pick A, the rings, with the details side by side
The rings are dragged on the map (snapped to the river line, whole km, mouth first); the download is the river line cut
at the km. Standard / Close-up as two square pictures (the owner's "A: Side by side"). Proved with real drags on both
phones (Mamquam River, 10 to 28 km, 18 km part, 11.5 MB kept; listed after a restart; removed):
`corridors-rings.jpg` (n1_pixel_mapbox; the iPhone's run passed the same steps, its pictures not kept: the docs
picture budget).

## Round 4 (2026-12-06): owner answers on #656
- 1, words and the way back: "the words are good make sure users can get back to section picking map from download map
  in the map card". The words stay. Built: once a part is saved, the Map tab's card says "Satellite saved: From x km
  to y km" ("Satellite still downloading: ..." while it downloads), and its button "Choose another part" opens the
  rings on the saved km with the saved detail. The window then says "When the new part is saved, the old part is
  removed." Replacing works like this:
  - The new part downloads beside the old one, and the old one is removed only once the new one is kept.
  - If the new download fails or is stopped, the old part stays.
  - The link is in the saved record, so a new part that finishes while the app is closed still removes the old one at
    the next start.
  - What the old part holds is not counted as "already on this device" in the new size.
  - New words, owner 2026-12-06 (dialog, after `corridors-rings-card.jpg`): "Keep them (Recommended)": the two card
    lines, "Choose another part", and the line about removing the old part stay.
- 2, the size card, the note and the "Detail" heading: keep them (kept).
- 3, the saved part's outline: "bolder". Built: a thick accent edge (4 to 7 px by zoom) on a wider case in the card
  colour, so it stands out on satellite. A part still downloading keeps the thin grey edge.
- A saved lake (no rings): its card shows only the "Satellite saved" line. Owner 2026-12-06 (dialog): "Line only
  (Recommended)".
Picture: `corridors-rings-card.jpg` (both phones: the card, the bolder outline, the rings opened on the part saved).
