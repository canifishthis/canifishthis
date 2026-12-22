# Tester feedback log (T1046)

One row per piece of feedback, report or crash kind since testing began (Play internal from 0.4.0, 2026-10-31; Play
Closed from 2026-11-19; TestFlight from 0.7.10). Each row names the ticket that took it and the release that fixed it,
so the production-access form can show the work (`questionnaire-draft.md`). Rules and upkeep: `README.md`.

**Public repo: keep it anonymous.** The tester column is a tag, never a name, email, install id or report id. Summaries
are short and neutral, in our words; no quotes that identify anyone (the tickets hold the detail).

## Columns

- **ID**: `F` + number, never reused.
- **Date**: when the feedback arrived (or the report / crash was read).
- **Channel**: `Play testing feedback` (Play Console form; none so far: Play testers send theirs to the owner) / `TestFlight` (read by
  `.venv/bin/python -m pipeline reports`) / `in-app report` (Report a problem, via the feeds workers; `prod` or `staging`
  worker) / `crash report` (automatic, via the feeds workers) / `email` / `in person` (told to the owner, or sent to him
  in a message; he relays it).
- **Tester**: an anonymous tag. `T-` = a person who told the owner; `TF-` = a TestFlight tester; `CT-` = a Play closed
  tester; `R-` = in-app reports (reports minutes apart from the same platform and version share a tag);
  `auto` = automatic crash reports (many installs). Two tags may be the same person when the source does not say.
- **Version**: the build the feedback was about, where known.
- **Status**: `open` / `in progress` / `fixed` / `fixed, owner read pending` (shipped, but the ticket's acceptance
  read is the owner's) / `declined` (the owner's call, with why in the ticket). A row whose ticket or follow-up ticket
  is still open counts as `in progress`, even when part of the fix shipped.
- **Fixed in**: the app version (or data release / worker deploy) that shipped the fix; `0.9.0 (pending, in rc.2)` while it is
  in a release candidate but not released (`make rc` and `make fixed-in` set it; `README.md`).

## Tester feedback (people)

| ID | Date | Channel | Tester | Version | Summary | Ticket | Status | Fixed in |
|---|---|---|---|---|---|---|---|---|
| F01 | 2026-11-06 | in person | T-1 | 0.6.x Android | Guided walkthrough: a step's card covered the control it described, and a step's words no longer matched the screen | T456 | fixed | 0.6.8 |
| F02 | 2026-11-19 | in person | T-2 | 0.8.x | Gear and Methods lines read like one run-on sentence; the bait "roe" line was worded oddly | T922 | fixed | 0.8.4 |
| F03 | 2026-11-19 | in person | T-2 | 0.8.x | Land where fishing is not allowed (reserves, private land) was hard to see on satellite and in light mode | T923 | fixed | 0.8.4 |
| F04 | 2026-11-19 | in person | T-2 | 0.8.x | Layers sheet wording read oddly; asked whether satellite imagery works offline | T924 | fixed | 0.8.4 |
| F05 | 2026-11-19 | in person | T-2 | 0.8.x | A water with only one section had no Map view, and the tapped part's highlight did not stay | T925 | fixed | 0.8.4 |
| F06 | 2026-11-19 | in person | T-3 | 0.8.3 iPhone (TestFlight) | The main map filled only two thirds of the screen after changing tabs | T928 (follow-up T938) | fixed (T938 closed in 0.9.0) | 0.8.4, 0.9.0 (T938) |
| F07 | 2026-11-19 | in person | T-3 | 0.8.3 iPhone (TestFlight) | Water map: boundary labels did not line up with the places they name, and the part looked mis-framed | T929 | fixed | 0.8.4 |
| F08 | 2026-11-20 | TestFlight | TF-1 | 0.8.3 iPhone | "% of this estimate" on a gauge card was unclear | T982 #1 | fixed | 0.8.5 |
| F09 | 2026-11-20 | TestFlight | TF-1 | 0.8.3 iPhone | Gauge percentage boxes on the map: suggested a gauge symbol instead (owner picked a shaded dot with the number) | T982 #2 | fixed | 0.8.5 |
| F10 | 2026-11-20 | TestFlight | TF-1 | 0.8.3 iPhone | "Much below normal" style wording: suggested plainer words (owner picked "far lower / lower / normal / higher / far higher") | T982 #3 | fixed | 0.8.5 |
| F11 | 2026-11-20 | TestFlight | TF-1 | 0.8.3 iPhone | Spot photo buttons: suggested icons (owner picked icon plus one word) | T982 #4 | fixed | 0.8.5 |
| F12 | 2026-11-20 | TestFlight | TF-1 | 0.8.3 iPhone | The sentence shown when no gauge reads a water was hard to understand; asked for plainer language | T982 #5 | fixed | 0.8.5 |
| F13 | 2026-11-20 | TestFlight | TF-1 | 0.8.3 iPhone | The app did not open at the tester's location (a dismissed first location ask was never offered again) | T982 #6 | fixed | 0.8.5 |
| F14 | 2026-11-21 | in person | T-4 | 0.8.x | The Trout / Salmon switch did not show clearly which one was on | T986 | fixed | 0.8.5 |
| F15 | 2026-11-22 | in person | CT-1 | 0.8.4–0.8.5 Android | Switching regulation sub-tabs (keep ↔ licence) scrolled through every section in between. Same message: positive overall on how much fits on a screen while staying readable | T1025 | fixed | 0.9.0 |
| F16 | 2026-11-22 | in person | CT-2 | 0.8.4–0.8.5 | The day picker stopped at December 2026 though the rule book is valid to March 31, 2027 | T1026 | fixed | 0.9.0 |
| F47 | 2026-11-26 | email | CT-3 | 0.9.0 Android | Zoomed out, the map shows almost no lake or river names, so a particular water is hard to find. Same message: positive overall (everything for a river system in one place; the rules looked accurate on the rivers checked; no bugs met) | T1200 #1 (T1210) | fixed | 0.10.0 |
| F48 | 2026-11-26 | email | CT-3 | 0.9.0 Android | Asked for a few more main towns on the zoomed-out map, as landmarks | T1200 #2 (T1209) | fixed | 0.10.0 |
| F49 | 2026-11-26 | email | CT-3 | 0.9.0 Android | The tapped water does not stand out enough; suggested a colour change to accent it | T1200 #3 | answered with no change (owner pick, T1200: the tapped water stays as it is) | 0.10.0 |
| F50 | 2026-11-26 | email | CT-3 | 0.9.0 Android | The many lines on the zoomed-out map (read as roads) made it hard to tell what everything is | T1200 #4, #5 (T1208, T1211) | fixed | 0.10.0 |
| F51 | 2026-11-26 | email | CT-3 | 0.9.0 Android | A water's regulations page is accurate but a lot at first glance; suggested very distinct headings or a slight colour change between sections (less so on a second look) | T890 #4 | open (T890, after production) |  |
| F52 | 2026-11-26 | email | CT-3 | 0.9.0 Android | Another map app the tester uses is easier on the eyes and shows the water more clearly (but has no labels); the tester finds a lake by scrolling and zooming, not by search | T1200 #6, #7 | in progress (look A in 0.10.0; hillshade T1204 open) | 0.10.0 (part) |
| F57 | 2026-11-29 | TestFlight | TF-1 | iPhone (TestFlight) | Asked for a way to type coordinates to create a spot | T1315 #2 (folded into T1317) | in progress (T1317) |  |
| F58 | 2026-11-29 | TestFlight | TF-1 | iPhone (TestFlight) | With location off, asked for location only while the app is open (it already is; no line said so) | T1315 #3 (folded into T1317) | in progress (T1317) |  |
| F78 | 2026-12-04 | in person | T-6 | 0.11 iPhone (MapLibre) | On a water's Info map, two numbered badges showed the words "min-max" instead of their numbers (a screenshot was relayed to the owner; the same item came again as a TestFlight note on 2026-12-05) | T1417 | fixed in main, shipping in 0.12.0 (T1417 closed) | 0.12.0 (pending, in rc.2) |
| F79 | 2026-12-05 | TestFlight | TF-2 | 0.11.0 iPhone | The other days did not look selected when tapped, though their text changed | T1426 #1 | fixed in batch 4 (the iPhone keyboard bar's fix, c37703d40; checked on the iPhone 2026-12-08), shipping in 0.12.0 | 0.12.0 (pending) |
| F80 | 2026-12-05 | TestFlight | TF-2 | 0.11.0 iPhone | After "Pick a day", the other day buttons could no longer be tapped or looked selected | T1426 #2 | fixed in batch 4 (the iPhone keyboard bar's fix, c37703d40; checked on the iPhone 2026-12-08), shipping in 0.12.0 | 0.12.0 (pending) |
| F81 | 2026-12-05 | TestFlight | TF-2 | 0.11.0 iPhone | Asked that the matching parameter in the table ("that day", "last week") be highlighted when a condition is tapped | T1426 #3 | declined (owner 2026-12-08: pictures A-C shown, picked "no change") | — |
| F82 | 2026-12-05 | TestFlight | TF-2 | 0.11.0 iPhone | A screen scrolls on without end (a screenshot was sent) | T1426 #4 | open: not fixed in 0.12.0; the lead (the page's keyboard inset) is in T1426 | — |
| F83 | 2026-12-05 | TestFlight | TF-2 | 0.11.0 iPhone | On opening, the fish icons take a moment to appear (only the key tab shows at first); the tester also preferred the earlier arrangement | T1426 #5 | fixed in part: the fish icons draw at once (e84b6d49f), shipping in 0.12.0; the arrangement stays (owner, T1426) | 0.12.0 (pending) |

## In-app reports (Report a problem)

| ID | Date | Channel | Tester | Version | Summary | Ticket | Status | Fixed in |
|---|---|---|---|---|---|---|---|---|
| F17 | 2026-11-21 | in-app report (prod) | R-1 | 0.8.4 Android | The gauge chart flickered when switching forecast model on first load | T985 #1 | fixed | 0.8.5 |
| F18 | 2026-11-21 | in-app report (prod) | R-2 | 0.8.4 iPhone | No downstream label on a river's Map view (now "Flows into …" at the mouth) | T985 #2 | fixed | 0.8.5 |
| F19 | 2026-11-21 | in-app report (prod) | R-2 | 0.8.4 iPhone | Map uncoloured after going to it from Conditions until a pan or zoom | T985 #3 | fixed | 0.8.5 |
| F20 | 2026-11-21 | in-app report (prod) | R-2 | 0.8.4 iPhone | Chart gestures: no way to drag the date bar; zoom and pan got in the way (owner picked a drag handle plus touch-and-hold) | T985 #4 | fixed | 0.8.5 |
| F21 | 2026-11-22 | in-app report (prod) | R-3 | 0.8.x | The Class II tag sat far right of the water's name and was easy to miss | T1004 | fixed, owner read pending | 0.9.0 |
| F22 | 2026-11-22 | in-app report (staging) | R-4 | 0.8.5 Android | Ditches drawn as part of a river's main stem in salmon mode | T1012 | fixed | 0.9.0 data (r-0aec88ed3edb) |
| F23 | 2026-11-22 | in-app report (staging) | R-5 | 0.8.5 Android | Switching to Runs took a very long time the first time | T1013 | fixed (T1013 closed; two cuts in 0.9.0) | 0.9.0 |
| F24 | 2026-11-23 | in-app report (staging) | R-6 | 0.8.5 Android | "Flows into …" should open the receiving water on its map, not its regulations | T1023 | fixed | 0.9.0 |
| F25 | 2026-11-23 | in-app report (staging) | R-7 | 0.8.5 Android | Odd highlighting on a lake (not reproduced on the web yet) | T1024 | fixed, owner read pending | 0.9.0 |
| F54 | 2026-11-26 | in-app report (prod) | R-9 | 0.9.0 | A feature ask: no "Report a problem" on a saved-spot page, and the layout and flow for a spot visited more than once | T1197 (folded into T1317) | in progress (T1317 built in 0.11.0; its phone checks left) | — |
| F59 | 2026-11-29 | in-app report (staging) | R-10 | staging build | A feature ask on gnis:9630: at the zoom the page opens at, the attribution and the whole-water button cover the water's label; make whole-water match the zoom buttons and centre better | T1349 | fixed | 0.11.0 |
| F61 | 2026-12-02 | in-app report (staging) | R-11 | 0.11.0 staging | A feature ask: no "Report a problem" on the Info tab; the "may be private" launch mark is too close in colour to the other launches | T1364 | fixed in main, shipping in 0.12.0 (T1364 closed) | 0.12.0 (pending, in rc.2) |
| F62 | 2026-12-02 | in-app report (staging) | R-12 | 0.11.0 staging Android | The Info tab's map should grow and shrink with a slide up or down | T1362 | fixed in main, shipping in 0.12.0 (T1362 closed; design first, done) | 0.12.0 (pending, in rc.2) |
| F63 | 2026-12-02 | in-app report (staging) | R-12 | 0.11.0 staging Android | The Info tab's "modelled fish up the river" highlight misses the canal | T1363 | in progress (fix built, in review) | 1.1.0 (pending, in rc.1) |
| F64 | 2026-12-02 | in-app report (prod) | R-13 | 0.11.0 Android | Opening Add a spot ended the app | T1361 | fixed (build 49 on Play Internal and Closed; production is the owner's) | 0.11.0 build 49 |
| F65 | 2026-12-02 | in-app report (staging) | R-14 | 0.11.0 staging | On a spot's page the tapped forecast day does not show it is selected; the spot picker should offer satellite | T1379, T1378 | fixed in main, shipping in 0.12.0 (T1379, T1378 closed) | 0.12.0 (pending, in rc.2) |
| F66 | 2026-12-02 | in-app report (staging) | R-14 | 0.11.0 staging | While a new app version downloads, the open notification shade blocks the Done button | T1381 | declined: the notification shade is Android's own (owner pick, T1381, 2026-12-07) | — |
| F67 | 2026-12-03 | in-app report (prod) | R-15 | production (0.11.0 era) | With Location off, the locate button leaves a note on screen that never goes away; it should ask to turn Location on | T1093 | fixed in main, shipping in 0.12.0 (T1093 closed) | 0.12.0 (pending, in rc.2) |
| F68 | 2026-12-03 | in-app report (prod) | R-15 | production (0.11.0 era) | Satellite cannot be turned on or off on every tab; maps with no switch should go back to the basemap | T1378 | fixed in main, shipping in 0.12.0 (T1378 closed) | 0.12.0 (pending, in rc.2) |
| F69 | 2026-12-03 | in-app report (prod) | R-15 | production Android (0.11.0 era) | In search the keyboard covers some results | T1377 | fixed in main, shipping in 0.12.0 (T1377 closed) | 0.12.0 (pending, in rc.2) |
| F70 | 2026-12-03 | in-app report (prod) | R-15 | production (0.11.0 era) | Asked why Sources shows the publishers and the linked sources as two lists | T1380 | fixed in main, shipping in 0.12.0 (owner pick A: one list by publisher, T1380) | 0.12.0 (pending) |
| F71 | 2026-12-03 | in-app report (prod) | R-15 | production (0.11.0 era) | The glossary's synopsis-page buttons are hard to tap; asked for highlighting there too | T1380 | in progress (the page link is in 0.12.0; the highlight box comes after 0.12.0, T1380) | 0.12.0 (part, pending) |
| F72 | 2026-12-03 | in-app report (prod) | R-15 | production (0.11.0 era) | The map lags when panning around | T1376 | open (planned for 0.12.1; measured on the Mapbox map first, T1376) | — |
| F84 | 2026-12-05 | in-app report (staging) | R-16 | 0.11.0 staging iPhone | On a water's page, swiping left or right did not change tabs | T1427 #1 | fixed in batch 4 (a left or right swipe changes a water's tabs; Android checked 2026-12-08, iPhone in the 0.12.0 phone pass), shipping in 0.12.0 | 0.12.0 (pending) |
| F85 | 2026-12-05 | in-app report (staging) | R-16 | 0.11.0 staging iPhone | A feature ask: after saving a spot, its dot on the map could not be tapped | T1427 #2 | fixed in batch 4 (a saved spot's dot opens on a tap; Android checked 2026-12-08, iPhone in the 0.12.0 phone pass), shipping in 0.12.0 | 0.12.0 (pending) |
| F89 | 2026-12-05 | in-app report (staging) | R-16 | 0.11.0 staging iPhone | Trying to pan the map made the whole screen scroll (the Info tab's small map) | T1419 | in progress (fixed in main for slow drags, #625, shipping in 0.12.0; a fast flick on Android still scrolls the page, T1419's open pick) | 0.12.0 (pending, in rc.5) |

## Crash reports (automatic)

Each row is one crash kind, or one triage of many kinds. Counts and stacks are in the tickets.

| ID | Date | Channel | Tester | Version | Summary | Ticket | Status | Fixed in |
|---|---|---|---|---|---|---|---|---|
| F26 | 2026-10-31 | crash report (staging) | auto | 0.4.0 Android | A tap on the map from a river's "flows into" link crashed the app | T345 | fixed | 0.5.0 |
| F27 | 2026-11-02 | crash report (staging) | auto | 0.4.0 Android | A native crash in the foreground with no stack (memory pressure suspected) | T351 | fixed (none since) | 0.6.9 |
| F28 | 2026-11-04 | crash report (staging) | auto | 0.5.0 web | Every web water page reported a fatal module-load error | T391 | fixed | 0.6.0 |
| F29 | 2026-11-05 | crash report (staging) | auto | 0.5.0 Android | A phone opened an older data release it could not read | T403 | fixed | 0.6.0 |
| F30 | 2026-11-05 | crash report (staging) | auto | 0.5.0 Android | Map style files failed to load after an in-session data update | T418 | fixed | 0.6.2 |
| F31 | 2026-11-06 | crash report (staging) | auto | 0.6.2 Android | Water map crashed when moving to another river's map | T444 | fixed | 0.6.6 |
| F32 | 2026-11-06 | crash report (staging) | auto | 0.6.1–0.6.2 Android | A map call ran after its view was gone | T445 | fixed | 0.6.6 |
| F33 | 2026-11-06 | crash report (staging) | auto | 0.6.3 Android | First install: a data file did not match its manifest | T446 | fixed | 0.6.8 |
| F34 | 2026-11-10 | crash report (staging) | auto | 0.4.0–0.7.0 | Error reports that are not defects (no Play services, test-bed runs, network) now classed apart | T595 | fixed, owner read pending | 0.7.4 + feeds worker 2026-11-12 / 2026-11-18 |
| F35 | 2026-11-22 | crash report (prod) | auto | 0.8.1–0.8.5 | Triage of ~20 untriaged production crash kinds (11 of them from one search engine's page renderer) | T1005 (folded into T595) | in progress (app fixes in 0.9.0; the worker's classes are T595, in review) | 0.9.0 (app fixes) |
| F36 | 2026-11-22 | crash report (prod) | auto | 0.8.4 Android | The Play update check asked for a version file only the staging bucket held | T1014 | open (owner: production file copy) | — |
| F37 | 2026-11-22 | crash report (prod) | auto | web | A search engine's renderer runs the web app on a cached old release | T1015 (folded into T1173) | open (T1173, future) | — |
| F38 | 2026-11-22 | crash report (prod) | auto | web | A tab left open across two releases met missing files | T1016 | in progress (T1016 partial: built, automatic refresh on main) | 1.1.0 (pending, in rc.1) |
| F39 | 2026-11-22 | crash report (prod) | auto | web, iPhone | Two single-report defects still to locate | T1017 (folded into T1365) | in progress (T1365) | — |
| F40 | 2026-11-24 | crash report (prod) | auto | 0.8.5 | A new crash kind, two reports: a read of a missing value (stack not yet read) | T1055 (folded into T595) | open (in T595, in review) | — |
| F41 | 2026-11-24 | crash report (prod) | auto | 0.8.5 web | The browser's stored data was cleared while the page was open, and the page reported an error instead of recovering | T1092 | in progress (T1092: fix built, in review) | 1.1.0 (pending, in rc.1) |
| F42 | 2026-11-24 | crash report (prod) | auto | 0.9.0 Android | A location request failed because the phone's Location setting was off, and the error was not handled | T1093 | fixed in main, shipping in 0.12.0 (T1093 closed) | 0.12.0 (pending, in rc.2) |
| F43 | 2026-11-24 | crash report (staging) | auto | 0.8.5 Android | The system ended the app for low memory while it was on screen | T1094 (folded into T595) | open (in T595, in review) | — |
| F44 | 2026-11-24 | in-app report (staging) | R-8 | 0.9.0 | Asked for a place to record fish measurements on a saved location, several per location, editable later | T1095 | open (feature; design first) | — |
| F45 | 2026-11-25 | told the owner | T-5 | 0.9.0 | The first download should respect mobile data: ask before downloading on data, and ask again if Wi-Fi is lost | T1109 | open | — |
| F46 | 2026-11-25 | crash report (prod) | auto | 0.9.0 iPhone | No push token arrived within 30 seconds while the developer was testing notifications on TestFlight | T996 | open (the push proof is owed after the App Store release) | — |
| F53 | 2026-11-26 | crash report (prod) | auto | 0.9.0 | A stored-data connection was closing while the app used it (a database "InvalidStateError"; stack and platform still to read) | T1195 (folded into T595) | open (in T595, in review) | — |
| F55 | 2026-11-26 | crash report (staging) | auto | 0.7.3-0.8.0 | Triage: 26 staging error reports from builds 0.7.3 to 0.8.0 (2026-11-13 to 11-18) marked old-build noise, no tickets (owner: "Mark as old-build noise, no tickets"); a kind that reproduces on 0.9.0 or later gets its own row | T1057 | declined (old builds; reopened per kind if it reproduces) | — |
| F56 | 2026-11-26 | crash report (prod) | auto | 0.9.0 | A fresh occurrence of the known "app ended while on screen" native crash kind (about 191 MB in use); still reported on 0.9.0 | T1057 (nearest: T1094) | open | — |
| F60 | 2026-11-28 | crash report (staging) | auto | 0.7.11, 0.9.0 | The More tab's DFO "checked" line threw: no DFO feed was read (x10) | T1350 | closed as old-build noise (T1350, 2026-11-30); a fresh kind gets its own row | — |
| F73 | 2026-12-02 | crash report (prod) | auto | 0.11.0 Android | The app ended on screen and in the background right after Add a spot opened (x3 and x1) | T1361 | fixed (build 49; production is the owner's) | 0.11.0 build 49 |
| F74 | 2026-12-02 | crash report (prod, staging) | auto | 0.10.0, 0.11.0 staging | Four web error kinds: the rules worker failed with no message, a map style expression error, a lost graphics context, and a bare "Script error." | T1365 | in progress (classes and the cause line on main; the worker deploy is next) | — |
| F75 | 2026-12-03 | crash report (prod) | auto | 0.8.1–0.11.0 | "Wrong magic number for PMTiles archive" (x128) and a tile parse error (x5): triaged in T1005 as one search engine's renderer, now also on 0.11.0 | T1374 | fixed (crawler class; feeds worker on production 2026-12-08, read back the same day) | feeds worker 2026-12-08 |
| F76 | 2026-12-03 | crash report (prod) | auto | 0.11.0 web | The web map's background worker file failed to load (first one since it was made loud) | T1375 | fixed in main, shipping in 0.12.0 (T1375 closed) | 0.12.0 (pending, in rc.2) |
| F77 | 2026-12-03 | crash report (prod, staging) | auto | 0.7.9, 0.10.0 | A file move or copy failed because the destination already existed | T1375 | fixed in main, shipping in 0.12.0 (T1375 closed) | 0.12.0 (pending, in rc.2) |
| F86 | 2026-12-04 | crash report (prod) | auto | 0.11.0 Android | The system ended the app for heavy CPU use while it was in the background (one report; the polls keep running off screen) | T1402 | fixed in main, shipping in 0.12.0 (T1402 closed) | 0.12.0 (pending) |
| F87 | 2026-12-08 | crash report (prod) | auto | 0.11.0 web | A code file failed to download, then was there when asked again (a network blip); it was reported as a defect | T1016 | in progress (fix built, in the merge queue) | 1.1.0 (pending, in rc.1) |
| F88 | 2026-12-08 | crash report (prod) | auto | 0.11.0 web | The web map failed once while drawing a line (a style value of the wrong kind); the third one-off of a kind whose cause is not found | T1365 | open (after 0.12.0, with the other web items) | — |

## The developer's own finds on a shipped build (not tester feedback)

The D rows are in `developer-finds.md` (same columns; left out of the questionnaire's tester numbers).

## Counts (refresh before applying)

As of 2026-12-08: 89 rows. 30 tester rows (tags T-1 … T-6, TF-1, TF-2, CT-1 … CT-3; some may be the same person), 26 in-app
report rows (tags R-1 … R-16), 33 crash rows, plus the developer rows in `developer-finds.md`. By status: 53 fixed (41 in a
shipped release or worker deploy, 3 of them with the owner's read pending: F21, F25, F34; 12 fixed on `main` for 0.12.0: F42,
F61, F62, F65, F67, F68, F69, F70, F76, F77, F78, F86), 1 answered with no change by the owner's pick (F49), 3 closed as
noise or declined (F55, F60, F66), 20 in progress, 12 open. Rows added 2026-12-08: F87 (a web code file that loaded when asked
again, T1016) F88 (a one-off web map line error, T1365) and F89 (panning the Info tab's small map scrolled the page, the owner's own T1419). Rows moved 2026-12-08: F79–F85 (the owner put T1426 and T1427 in
0.12.0), the rows whose ticket closed on `main` (listed above), F66 (declined), F75 (feeds worker on production), F71 (part in
0.12.0), F72 (0.12.1). **When 0.12.0 reaches testers:** each `0.12.0 (pending)` becomes `0.12.0` and its status `fixed`
(F71: `0.12.0 (part)`), and the batch 4 rows F79–F85 get the same once batch 4 has merged. Play Console testing feedback:
none (owner 2026-12-05: all feedback came to him directly or through iOS). Recount before applying.
