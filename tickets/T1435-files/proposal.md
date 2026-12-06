# T1435: the Mapbox logo and a printed credit line, together (proposal)

Whole options only; nothing is built, nothing ships. One question for the owner at the end.
Phone only: the web draws no Mapbox logo, so no web pictures.

**STATE: the pictures are NOT made yet.** The device queue was long and the lane was told to wrap up. The mock is written
(uncommitted, in the lane's worktree `~/dev/personal/wt-T1435`: `app/packages/map/src/native/MockCreditsT1435.tsx`, a hook
in `PhoneMap.tsx`, and the scenarios `credits-t1435` (Android) and `credits-t1435-ios`). The rules below are read; the
options are described in words and need their pictures before the question is asked. Commands owed (reinstall only):
`HEAVY_LOCK=$HOME/.claude/heavy-job-3.lock scripts/heavy.sh t1435-android 30 -- bash app/tools/testbed/session.sh --build --max-min 60 -- node app/tools/testbed/run.mjs credits-t1435 --no-r2`
and `HEAVY_LOCK=$HOME/.claude/heavy-job-2.lock scripts/heavy.sh t1435-ios 30 -- bash app/tools/testbed/session-ios.sh --build --max-min 60 -- node app/tools/testbed/run-ios.mjs credits-t1435-ios`;
then one labelled `T1435-options.png` (Today, A, B, C x light/dark x streets/satellite x both phones), 320 px and the
largest text checked.

## What the rules allow (read 2026-12-06)

Read with a fetch tool: each quote below is what the tool returned for the page, not the page read by eye. The page was
not read in full, so a rule that is missing here may exist.

| Thing | Allowed? | Source and sentence |
|---|---|---|
| Style the Mapbox logo (colour, size, look) | NO | https://docs.mapbox.com/help/dive-deeper/attribution/ : "You may not style the Mapbox logo." |
| Move the logo | Yes, on the map | same page: "While you may move the logo to a different corner of the map, we require the Mapbox logo to appear on our maps". Android: "You may move these elements to a different position, but they must stay on the map view." |
| Hide the SDK's (i) button and print the credit instead | Yes, if the text is on the map | same page: "If you decide not to use it, you must include attribution on the map in a text format." (the (i): "Mapbox includes this built-in information button for your convenience.") |
| What the text says | (c) Mapbox, (c) OpenStreetMap and "Improve this map", linked | same page: "The text attribution contains at least three links"; and https://docs.mapbox.com/help/getting-started/attribution/ : "You must properly attribute and link Mapbox and OpenStreetMap when using the Mapbox Streets tileset." |
| Satellite | add (c) Maxar, linked | "If you choose to use one of our Satellite styles, you must also include (c) Maxar as a link to https://www.maxar.com/." |
| "Improve this map" link | carries the map's place | "the "Improve this map" link should also include the current coordinates and zoom level of the map." (we already do this: `linkAt`) |
| Telemetry opt-out | in the app, elsewhere | "you must provide a telemetry opt-out option elsewhere in your application" |
| Shorten the wording ("(c) Mapbox (c) OSM") | NOT SAID | The guide gives only a print form, "(c) Mapbox, (c) OpenStreetMap", for pictures that cannot link. It says "You may not otherwise alter the Mapbox logo or text attribution notice" (Unity page). So: keep the words whole, ours to place. |
| Our own font, size, colour for the text | NOT SAID | No sentence either way. The text is a notice, not the logo; a different face or colour is a judgement call. A risk, listed per option below; Mapbox support can say yes or no in writing. |
| A tap-only credit (the SDK's (i)) | Mapbox: yes. OpenStreetMap: weak | OSMF (https://osmfoundation.org/wiki/Licence/Attribution_Guidelines, quoted in T1421 / PR #642): attribution "must be legible and understandable" and "should not require individuals to interact with the map ... to see the attribution". A printed line meets that; the (i) alone does not. Today the OSM line shows for 5 seconds at start, then folds. |

Not found on the pages read: any rule on the SDK button's size or colour, and any sentence that says a printed line may
sit BESIDE the (i) (it does not forbid it either).

## The options

Phone, Mapbox. Every option: the real logo at the SDK's size and place, untouched. Pictures (owed): `T1435-options.png`
(Today, A, B, C; Android and iPhone, light and dark, streets and satellite). The credit text is the same in every option:
streets "(c) Mapbox (c) OpenStreetMap . Province of BC"; satellite adds "(c) Maxar". "Improve this map", the other licences and
the telemetry opt-out live in the card a tap on the line opens (the card exists today).

- **Today.** Logo, the SDK's (i), the scale in one row. No credit words on the map except the 5-second OSM line at start.
- **A (Recommended).** The printed line in a card (the scale's own: paper ground, thin frame, ink words) over the row; the
  row is logo + scale (no (i)). The line is the credit button: one tap opens the card. What: one look for logo and words,
  words sit on the grid line the scale uses. Cost: removes the SDK's (i) (allowed by the sentence above); hides a little map.
  Risk: the line wraps to two lines on 320 px with satellite; the card needs a phone-wide test at 1.3 text.
- **B.** Bare words, same baseline as the logo, to its right, with a paper halo (no card); the scale moves to its own line
  over. Reads as "the logo with its caption". Cost: scale leaves the row the owner picked on 12-05. Risk: bare words on
  satellite read worse; less room at 320 px (wraps to two lines beside the logo).
- **C.** Keep the SDK's (i) beside the logo and add A's printed line over the row. Safest with Mapbox (their own button
  stays) and OSM (words printed). Cost: two credit buttons (the (i) and the line) side by side; the busiest look.

## Question (dialog-ready)

"Which look for the Mapbox logo and the credit words on the phone map?" with the picture `T1435-options.png`:
- A: the credit line in a card over the row; the (i) goes (Recommended)
- B: bare words beside the logo, the scale above
- C: keep the (i) and add the line
- D: keep Today (the (i) only)
