# T1600 page: what the cloud PRs of 2026-12-16 and 12-17 did not run or see

The cloud has no data, no atlas, no phones and no heavy.sh, and its full app test run often stops at a time limit.
Each line: what to run or open, what should hold, (PR, ticket). Levels as in `docs/runbooks/cloud-sessions.md`
"Test on the Mac" (owner, 2026-12-17: "All as proposed"). A failed line becomes a new ticket.

## 1. Before merge (open PRs: the Mac runs these, then arms)

### Shared
1. #1087 (T1164 item 2): build beside live (AGENTS 17) and read the binding diff. MacMillan Creek's channel into
   Diana Lake (360244113:889) drops the Skeena River's row. Forsyth, Koksilah, Halfway (into its pond) and Stirling
   (into Acme Lake) keep theirs, or each flip goes to the owner. Note any channel whose lake drains into the reach's
   own river (an ancestor code): the PR refuses it as "another basin", and that reading is not ruled yet.
2. #1084 (T560): about 40 data writers now go through one `atomic_write`. Run the data tier (`--with-data`) and
   `-m slow`. Re-cut the mini release on the Mac: it must match the PR's re-cut (97 fixture files, "answers
   unchanged"). Time one per-station gauge feed write (one fsync per file, not measured).
3. #1086 (T1455): the data tier of the curation review tests (`test_curation_review_*`, `--with-data`). Open the
   review app on a copied root and post and clear a mark there. Never the live `marks.jsonl` (A8).
- T1649 (false dams): run facts and deliver again on the same atlas. Compare `falls`, `falls_osm`, `dams` and `reach` with
   `tickets/T1649-files/expected-change.csv`: 58 rows on 52 waters, nothing else. The Fraser lists no dam.
- #1181 (T1720): build beside live and read the binding diff. Only waters inside the Capilano, Seymour and Coquitlam watersheds and the
   Greater Victoria Water Supply Area move, plus Cornett Lakes, each to closed all year. The Seymour, Coquitlam and Capilano rivers keep
   their own rows below the areas; Phyllis, Houlgate, Old Wolf and
   Waugh creeks and the Sooke River do not move. `python -m pipeline.regs.local_closures --outside <bundle.sqlite>` lists three unnamed
   creeks at most (T1720). The `salmon` size gate passes.
- #1181 (T1722): the same build has the National Wildlife Areas. If the area-edge gate (G6) stops on `wildlife_areas_closed` or `wildlife_areas_open`,
   write the listed stretches into the PR: they are owner calls. The diff moves only waters inside the eleven outlines (list in the ticket).
   If `calendar.moments` stops on two night windows on one creek (Widgeon beside the Pitt River), write that into the PR too. On a phone: Widgeon
   Creek lists "Rules in Widgeon Valley National Wildlife Area", and Vaseux Lake says it is partly in its area.
- T1723 (city closures, branch `claude/project-thread-i6bpxt`, after #1181): an ATLAS build first (new lake names and two outlines join only
   there), then the bundle beside live. The binding diff moves only the waters the owner accepted (table in T1723), each to closed all
   year. Surrey Lake in Region 3 and Mahood Creek do not move. Search finds each new name. 21 Mile Creek closes above its new cut only,
   Chilliwack's four nature areas close inside their lines while the Vedder River and its side channel stay open (read this one in the diff),
   and Lake Maxwell is grey on the Rules map and its own map, says "No public access" and keeps its motor rule.
   Docks and beaches (eight entries, table in T1723): the diff adds a standing rule to those lakes and moves no state or map colour (Stuart Lake
   stays "Region rules only"). On a phone, Osoyoos Lake lists "at swimming beaches, May 1 to October 1" under "Where you can't fish", also in winter.

3a. #1132 (T1645, salmon notices): on staging run `deploy/staging/feeds.sh`, then `deploy/staging/sync-inputs.sh`, and
   wait for (or start) one DFO run. In the Salmon view, Kuthai Lake and Atlin Lake show the card "A DFO
   rule to check on this water" with the notice's number and dates. Their answers and the feed's `locations` are unchanged.

3b. T1645 step 2 (closed answers): FULL atlas build beside live (AGENTS 17) for two new cuts, on the Silver Salmon River at
   Kuthai Lake's creek and at the lake's outlet; both must be placed. The river above that creek keeps the Taku rules. The reach run places
   `6:yukon-river-drainage:notice` (about 305 waters, none outside Region 6) and `6:silver-salmon-river:notice`. In the salmon
   diff chinook goes to closed on the first; every salmon goes to closed May 15 to March 31 on the second; nothing else changes. Atlin Lake reads chinook closed with "DFO fishery notice FN0495, 2026"; its other fish are unchanged.

3c. T1493 (a credit asks for no new atlas, `pipeline/common/licensed_file.py`): merge it ONLY together with a data build that
   rebuilds the atlas anyway, since it moves files the live atlas recorded. After that atlas is promoted,
   `python -m pipeline.atlas.inputs` says nothing is behind; add a comment line to `pipeline/common/sources.py`: it still says so, and
   `python -m pipeline build --dry-run` reruns neither reach nor tiles (facts and deliver, yes). Undo the line. (A new
   licence record written INTO a curated file the atlas reads, as `added_streams.json`, still asks for an atlas: that file is hashed whole.)

4. #1087 (T1164, crash/3): deploy the staging and production feeds worker before any app build that sends crash/3
   reaches anyone. An old worker answers 400 and the report is dropped. Production is the owner's (A7).
- T1179 (December 2026 book, branch `claude/project-thread-h8h7d7`): build beside live (AGENTS 17) and read the binding diff. Only these
   move: Cowichan r1 gone; Heber r1 dates; Salmon River (3-26) r3 on the whole river and its tributaries with r1 and r2 still only below
   the Falkland bridge; the new Bessette Creek row and its streams; Granby r6 and its tributaries' r2; Okanagan r7; the Oxbows' r2;
   Similkameen r4 and its streams, the Ashnola, Tulameen, Asp Creek and Little Muddy Creek (own rows) among them; the Kettle's tributaries' r1 off the Granby and everything above it, and off nothing else. Then the
   data tier (`--with-data`: `test_rules_round`, `test_rulings_pinned`, `test_guide_examples`). The extraction was read on Linux: run
   `extract_synopsis --check-against pipeline/regs/extraction/baseline/2025-27.json` once. Coquihalla (PDF p.24) lost its last words
   on the Mac before; a different reading there is a machine difference to settle, not a book change.
- T1493 (staging deploys, branch `claude/project-thread-mldurl`): `deploy/staging/site-all.sh --dry-run` on the release branch or
   main. It says "site gate: this tree is app …" and ends in the dry run of wrangler 4.171.1. Nothing is deployed.
- T1179 (three late rulings, branch `claude/project-thread-y3lwhi`): build the atlas beside live (AGENTS 17) with the new `cuts.json`,
   then the reach run, and read the per-rule binding diff before the merge. The build log says "marshes read as lakes (P9): N",
   N = 45 plus the Okanagan oxbows drawn as wetlands (they join the river in a later step).
   Only these may move: rules for lakes gain the 45 named marshes (and their watershed's sturgeon, lake trout and bull trout
   rules); Campbell River r1 and r7 go from 8504-7479 m to 7479-5644 m, r5 to 5644-4519 m, r6 starts at 4519 m, r4 (the
   tributaries) unchanged. No other water moves. Then `--with-data` and `-m slow`, tiles, deliver, and the answers diff:
   Robb Lake's bull trout is "release all" Aug 15-Oct 15 and 1 a day on the other days. The facts stage runs clean
   (`water_facts/lakes.py` refuses two lakes on one waterbody key). Expected with it: the 45 get an area, lake facts and an
   info card, the word "lake" for "wetland", and `water: "lake"` in the tiles' wetland layer. Open one marsh's card, and look
   at it on the map: drawn as before.
- T1686 and T1848 (#1275):
    T1686: a full atlas, facts, gauges and bundle build beside live, then the binding diff by place, then what the ticket's last list
    names ("flows into" of eight lakes, "TIDE:" lines, Sproat 2.6 km, Donnely Lake 33 m). It stops if two waters flow into each other.
    T1848: the same build; its ticket's list says what to run before it and what to read after it.
    T1648 (branch `fix/T1648-lakes-show-their-own-depth`): the same build's facts stage; its ticket names ten depths to read after it.

- T1832, Frog, Katherine, Redfern and Squirrel lakes (branch `claude/project-thread-55cmkh`): a NEW ATLAS first (a reach run on the old one stops at the new
   lakes). Binding diff, only these: `wbk:329021836` and `wbk:329021863` gain Frog Lake's four rules; Katherine Lake's three move from
   `wbk:329098146` to `wbk:329184498`. `wbk:329355288` gains Redfern Lake's three rules;
  `wbk:329126717` and `wbk:329126778` gain Squirrel Lake's three. Unresolved rules drop by 10 (18 to 8). Then `--with-data` and `-m slow`.
- T558 item 7 (the review tool's Reports tab, branch `claude/project-thread-rwrdv9`): with the real `.run-token.prod` and
   `.run-token`, start the review tool, open Reports, press Sync. "Live app" and "Staging" each fill and say when they
   synced; statuses set before are still there; Crashes lists both. Move `.run-token.prod` away and Sync: Live app says
   why, Staging still fills. Put it back. (2026-12-22: Staging gave up after 30 s. Fixed; test again. It needs no worker
   deploy: the first Sync of an old worker may take a minute or more, up to 3. After the next worker deploy: seconds.)
- T1455 (gauges and tidal tools, branch `claude/project-thread-t5bjbz`): no answer may move.
   1. `scripts/heavy.sh t1455-tests 40 -- bash scripts/pytest-chunked.sh --only 'gauge|tidal|datum|diversion|t1455|stage_content|build_command|source_content|mini_deliver|match_trust|build_key_holes|stepcache|curated_writer' -- --with-data`
   2. `scripts/heavy.sh t1455-atlas 50 -- .venv/bin/python -m pipeline.atlas.build --full --out data/generated/side/t1455/atlas/full_next`
   3. `scripts/heavy.sh t1455-reach 50 -- .venv/bin/python -m pipeline.atlas.reach.cli --build data/generated/side/t1455/atlas/full_next --out data/generated/side/t1455/reaches/full_next`
   4. `.venv/bin/python -m pipeline.atlas.reach.binding_diff data/generated/reaches/full data/generated/side/t1455/reaches/full_next`
   Line 4 ends with exit 0 when the live run was made from the same curated data and the same `main` code. If either
   moved since, run lines 2 and 3 on this branch's merge base into `side/t1455-base` and compare with that instead.

- T1653, T1660 to T1664, six fixes (branch `claude/project-thread-qmwpme`): a NEW ATLAS first (T1662: a reach run on the old one stops at
   `wbk:328991062`). The registry holds `seeley_creek__seeley_lake`, `south_atnarko_river__tenas_lake` and `wbk:328991062`.
   Binding diff, only these: `360878501:0`, the South Atnarko below Tenas Lake (630 m), gains `atnarko_bella_coola_rivers.r2` and nothing
   else does; Seeley Creek
   above the lake (2.6 km) loses its row; Weaver Lake and Kootenay Lake (Main Body) gain one note each, no creek does; four lakes swap
   the Morgan and Little Mitten rows; `wbk:329220512` is no longer a named water.
   Answers diff: those, plus no set lines and no dead fish bait on Kinbasket, Ross, Ahbau, Geese, Captain Harry and one unnamed lake
   (5 and 6); one unnamed lake (7A and 7B) cites another rule for the same answer; Gwillim and Muncho show "1 over 50 cm" beside their 2.
   Then `--with-data` and `-m slow`. Look at Weaver Lake and Kootenay Lake: "Part of this lake is closed" at the top, the lake open.
- T1800 and T1801, the closures answered on the findings page (the same branch and the same new atlas): the exact lines are in
   [tickets/T1800-files/mac-checks.md](../T1800-files/mac-checks.md).
- T1643 (reuse of a finished build): `deploy/staging/site-all.sh --dry-run` still ends in wrangler's dry run on the Mac, and
   `node app/tools/smoke-staging.mjs --chrome` says "Chrome starts" there. Nothing is deployed.

- T2120, the rest of it, at the release pass, on a phone:
   1. Move the map to Merritt, close the app fully at once, turn location off for the app, open it: the map is at Merritt. With location on it
      opens where you are.
   2. A new install: "I understand" is the only button of the first notice and "Continue" of the units. The tour comes with no question over it; its last
      card says "Next, your phone asks for your location, to show the waters near you."; the question comes after the last card, and after Skip.
      With an in-season notice that is not on the map yet: its sheet opens by itself only once the question is answered, never under it.
   3. More, Offline maps: Mobile data has Always, Ask and Wi-Fi only, the same one as Settings. Change it on one page, look at the other.
   4. Facts, Runs: tap Coho, then Steelhead: only Steelhead is on. "All" shows every fish.
   5. Open the Key, tap two colours: nothing moves. "Show all" is in the Key. Shut the Key: its row at the bottom is there.
   6. A river's Map, open the list of parts, tap Upstream eight times: the chosen row stays in view.
   7. More, About, scroll down, Data sources, Back (the button and the phone's swipe): About, at the same place, with no blank page between.
- T2120, the back swipe on a water's Map tab (branch `feat/T2120-ios-swipe`), Release pass, iPhone:
   1. Map tab, open the Fraser River, Map. Put a thumb on the very left edge, half way up the map, and swipe right: the page follows the thumb,
      then the browse map is back, whole and in its place. The river's map did not move. Do it five times: slow, and as a quick flick.
   2. The same swipe, but let go after about 1 cm: the page springs back, nothing else moves.
   3. Start the swipe a little further in, 3 to 4 mm from the edge (16 to 24 px), five times, slow and quick: each time the page goes back or the map
      moves. The page never stays part way to the right.
   4. Start a drag a thumb's width (2 cm) from the left edge: the map moves as before. Pinch and tap as before; the scale bar and "i" too.
   5. Do 1 once with a swipe that goes up, then right: no jump. Then Rules, Conditions and Facts: the edge swipe goes back as before.
   6. Hold the phone sideways: the map stands at the right, and a drag from its left edge moves it.
   7. An Android phone: on the same map a drag from just inside the left edge moves the map as before, and the system's back swipe goes back.
- #1570 (T1493, `make rc` runs the gate and both phone builds side by side; repo only): on a release branch with it, `make rc DRY=1` lists gate,
  android and ios and builds nothing. `pytest pipeline/tests/test_rc.py pipeline/tests/test_deploy_gates.py pipeline/tests/test_soft_gate.py`
  passes (six need `rsync`). With `n1_pixel_mapbox` up on the gate's port, `TESTBED_AVD=n1_pixel scripts/release-gate.sh` refuses before it
  builds. At the next rc: neither build uploads before `app/dist/rc/<rc>/gate.txt` says PASS; write the times in T1493.

## 2. At the next data or tile build (merged; check when the build runs)

### Shared
5. #1059 (T1125 item 3): the reach run prints the one-bank tally, and report.json holds `dfo_one_bank` with the same
   numbers.
6. #1063 (T1469): the rebuilt tiles carry the big-lake name points from z13. Measure the z12 tile size (AGENTS 42:
   T1438 says z12 is already the heaviest).
7. #1085 (T797): read E6 on the live data. The sweep set its status without checking it.
- T1710: the first atlas promote may refuse a cut the build used to call made: read each one listed. The first release says
  "NOT COMPARED" for three lists, once. Neither is a fault of the build.

- T200 (stocked lakes, after every data build that is promoted): `.venv/bin/python -m pipeline.stocking.matches --check --release`. It
  prints "2621 stocked lakes: …" and names no lake as "is not a water of". A named lake: stop, it needs a new id in
  `data/curated/stocking/matches.json`. Lines "in … now, take it off `absent`" are good news and stop nothing.

## 3. Release pass (phone and web; these do not block a merge)

### Shared (both apps)
8. #1082 (search): search a misspelt water ("Squamsh"). The waters come first and "Where rules change" sits below
   them, on the phone and on the web.
9. #1061, #1063, #1064, #1065: T1600 lines 69-73 (part link, More rows, small maps, start link hold, big-lake names).

- T200 (stocked fish, once the feeds server has its first stocking file): open a stocked lake, Facts tab. "Stocked fish" shows the
  calendar, and "Show dates and numbers" opens the list. Then flight mode, close and open the app: the same lake still shows it.
  Shannon Lake (West Kelowna, a lake in two halves) shows it on both halves. Settings, Units, Imperial: the weights are in oz and lb.
  Before that file is there: the Facts tab has no "Stocked fish" and says nothing about it.
- T200 (the daily read, staging first; the owner alone turns it on), in this order: `STOCKING_LIVE = "on"` in `wrangler.toml`; `deploy/staging/feeds.sh`;
  `deploy/staging/sync-inputs.sh`; `POST /run/stocking`. The worker goes BEFORE the sync: a worker from before #1336 does not list
  `private/feeds/stocking/lakes.json`, so the sync refuses it and exits 1, and `upload.sh` stops there too, with stocking on or off.
  The run answers `ok: true` with about 760 lakes and no events. A second run: `push: null`. Production, later: the same order with `wrangler.prod.toml`.
- T200 (stocked map, same file): map, Facts tab, press Stocked. Zoomed out you see fish with a number. Tap one: the map zooms in and the
  number splits. Tap a "1": that lake opens. Zoom in close: every stocked lake has a coloured square, and a tap on it opens the lake,
  also where two squares touch: the one nearest your finger. Open the
  Key both zoomed out and close. Press Runs: all squares go away. Do it once in light and once in dark, on both phones.
- T200 (stocked lake alert, same file, both phones): a stocked lake, Facts tab: turn on "Alert me when this lake is stocked". The phone asks once.
  More, Notifications: the lake is in "Stocked lake alerts" with On and Delete. A real notice needs a new stocking in the file: on the test channel,
  add a row with today's day to that lake, then wait for the next check. The notice names the lake and the fish; a tap opens the lake's Facts
  with that stocking in it, also when that page was already open.

### Web app
10. #1065 (T1100): after the next staging site deploy, `/open-source` opens as a page (not plain text) and every
   footer links it.
11. #1087 (T1164): use the keyboard on a water page and force a screen fault. The focus lands on "Try again". Focus
    held elsewhere before the fault stays where it was.
- T1643 (faster page build): the release's own page build (`site-all.sh --build-only`) ends as before. Note its thread
    counts and seconds from the last `seo:` line (881 s before), and that memory stays clear of heavy.sh's limit.

17. T1140, frozen river pages: on a real phone's browser, after the next staging site deploy, open `/water/chilliwack-river`. The
    page opens on the Map view with its list of parts, only the map itself fills in, and the page answers taps.
    Dawson, 2026-12-22: "We want multi part waters to always open to map from Google but frozen sounds like it would be jumpy?"

### Both apps, T1652
18. T1652, the ended rules: on a phone with its date set to April 5, 2027, the Rules map and a water's own Map show "Out of date:
    these rules were valid to Mar 31, 2027." The bar covers no button, and a tap opens the Province's page.

### Both apps, T1670
19. T1670, the picked day: on a phone, pick August 1 on Anderson River and open Lake trout, Sources. It says "Here, on Aug 1". Go back to
    today: it says "Here, today".

### Mobile app
- T2151 (river temperatures), any phone, once: Conditions, Temp: the Chilliwack River wears its gauge dot's colour, its side creeks and the lakes are grey.
    Then Flow, Temp, Flow: never a flow colour under Temp. Then the same over satellite, zoomed in and out.
- T2151, the Fraser's blue stretch, release pass, any phone: Conditions, Temp, the Fraser from Laidlaw to the Harrison: one colour where the gauges at
  both ends are in one step of the Key.
- T2172 (insect hatches), release pass, any phone: the Elk River's Facts, press the "Insect hatches" card: the page opens at its top. Press a bar, a group and
  "Green drakes": each answers at once. Back (button or edge swipe) goes to the Facts where you left them, not off the river. Then Roche Lake, and once
  in dark with the phone's largest text: no word is cut.
  Opened from the map, the small map at the top of the Facts still pans and zooms, before and after the hatch page was open.
- T2197 (Facts cards, one key on every map), an iPhone first, then an Android phone, before the merge: on Rules, Conditions and Facts press "Key", scroll it, shut it, ten
  times each, also with the largest text and with the phone sideways: the app stays open, the popup stands over its button and under the search field, and the button is in
  the same place on all three. On Facts also the fish list, a month's bar, Stocked and Depth. Then the Facts of the Vedder River, Cultus Lake and Elk Lake: the corner button makes the map big and
  small again, a press on "Along the river" moves it, and the "i" is never under a card. On the smallest phone with the largest text
  the words of the bottom tabs stand apart ("Conditions", not in capitals).
- T2149 (tab switching), an Android phone, before the merge: `run.mjs tab-times` and `switch` on rc.3 and on the branch's build. Map,
    Conditions, Facts and back, after panning a while: faster than rc.3, no flash of grey, and each tab in its own colours. Then the same after
    a change of light or dark, and after satellite on and off. Then `cond-open`: Norrish Creek back near rc.1's 383 ms, and far fewer than 600 reads.
    An iPhone too (the binding patch is new Swift, not compiled in the cloud): start on Rules, open Conditions, zoom in and out twice. The
    flow arrows keep the colours of the flow, never the red of a closed river, and river names show at the same zooms as on rc.3.
- T1822 (land in the key), any phone, once: the Rules, Conditions and Facts maps, Key open: the "Land" group's four squares look like the land
    on the map (red hatching crossed, purple hatching one way), at the largest text and in dark mode.
- T1825, T1826, any phone, once: a water's own Map offers only Map, Satellite and Corridors. Private land on and zoomed out: the key says to zoom
  in. A gauged river with no usual range is dashed. Conditions, zoomed far out: the areas have the same colours as the key.
- T1749: save Cultus Lake (Map tab, "Save satellite for offline"), then airplane mode and the Corridors layer: the satellite fills
   the whole lake inside one outline, with no plain patch or line in the middle. The same on Harrison Lake, on iPhone and Android. One saved with 1.0.0 before the update
   shows the same, with no new download.
12. #1083 (T558): in airplane mode, send a report. It reads "sent later", stays through an app restart and sends
    once back online. The What happened box stops at 4000 characters.
- T1688 (colours and words), any phone, once: Facts, Runs, Steelhead: Harrison Lake wears "Passing through", and the key's square for it. A
    water's own Map with another day picked says that day. Facts, Depth: the Key button's bars are blue.
13. #1087 (T1164): a screen fault with TalkBack and with VoiceOver on. The focus does not jump (the phone is unchanged).
14. #1065 (T1338): an Android backup and restore keeps the spots, and the old `spots.spots` file is not in the backup.
- T1073 (Update only when the store's build reads the new data): Play Internal, a phone two builds behind, a staging
   manifest that asks for the newest app. While Play offers the middle build, the bell says "not available for your
   phone yet" with no Update. When Play offers the newest, Update is there and installs. Close the app during that
   update and open it again: Update is still there and resumes it.
15. #1059 (T1125 item 4): on the Nakina, the north bank shows no stripe and no card line while DFO lists no rules for it.
    Also (T1651, link to a one-part river): open `https://canifishthis.ca/?regs=gnis:3062` from another app. The app opens the
    Vedder's Regulations, not its Map; `?regs=gnis:8634` (Chilliwack) still opens its Map with the list of parts.

16. T1603 (App Review fixes): on an iPhone, a fresh install's location question reads "Allow Can I Fish This? to show where you are
    on the map…" and ends "goes to a weather service."
17. T1603 (first download page), iPhone and Android, fresh install: the page shows on Wi-Fi with one button and on mobile data with two;
    nothing downloads before a press; closed without an answer, it shows again; after a press and a kill mid-download, it does not.
    Started in airplane mode, then back online with no tap: the page comes up within about a minute. An update over 1.0.0 never
    shows it. Android: `install` and `bg-install`; iPhone: `first-relaunch`. A network capture shows no request to our map count or crash
    address before the press; note whether Mapbox sends one (its set-up runs at app start).
    T1681, Android and iPhone, Satellite on a slow line, "Zoom buttons" on: pan, press + before the pictures are in; the map must
    not go back. Time a first open in Satellite until rivers have colours and answer a tap; over about 3 s is worth its own fix.
    T1683, any phone, once: on Conditions tap the dot "Chilliwack River Above Slesse Creek": the page is the stretch above Slesse Creek with
    that gauge chosen, and Back is the map. Tap the North Arm Fraser dot at Vancouver: the gauge's own page stays.
    T1745, any phone, once: on Rules pick Salmon, open Lost Lagoon (Vancouver), Map tab: the lake is red, not blue.
    T1746, any phone, once: Nitinat River, Map tab, the part "Little Nitinat River confluence to Powerline crossing": red, not orange.
    T1747, any phone, once, app just started on a weak line: open Nitinat River at the same part: the page says Closed from the start, never Open.
    T1820, any phone, once: app not opened for two days, then opened in airplane mode: the Rules map says "DFO closures last checked ...";
    close the line: the bell counts one more and holds it; back online it leaves the bell by itself.
    T1682, any phone, once: open a lake with a depth chart from Rules, Facts, "Show on map": the Runs tab opens on that lake. With the same
    lake's Facts open, tap a link to a gauge's page: the gauge's page opens.
    T1685, T1689, T1684, any phone, once: a river's Conditions, 72 h, 1 week and Year: the line, its numbers and the date bar draw (a
    reading alone is a dot). Leave the app open past midnight, or change the phone's date: "Now" and the days move on.
- T1687 (low windows and sheets), both apps: on the smallest iPhone and a small Android at the largest text, open a sheet with a long
    title: Done stays on screen and the text scrolls. Tap a boundary mark on the Stamp River's map: its title and × stay. Turn the
    phone sideways in its browser: the search field and the map buttons stand side by side and clear of the notch, and typing in the
    search does not change the field's width. Open a saved spot from the Spots tab and go back.
    T1827, at the next data build: rebuild `clim.json` (`pipeline.gauges.feed.climatology`). It must hold `tidal` (Steveston in it),
    `unsettledLevels` with 07FD001 and 08KH019, and `levelShifts` with 08HB017 cut at 2024. Compare it with the one before: no flow band may change, and
    only 08HB017's level bands. After the feeds worker runs with it, Steveston's level rank barely moves between low and high tide.

19. T1658, before #1167 merges: its three steps on an emulator (empty `release/current`, then one file in `release/data/`): the app opens.
20. T1658, after #1165 and #1166 merge: deploy the feeds worker. The next run keeps the salmon warnings and reads the in-season page.
20b. T1744, on a phone at the release pass: Kootenay Lake, Facts: the boat, anchor and tent marks are small on the whole lake and grow when
    you zoom in.
21. T1658, next data build (#1175, #1176, #1178, #1187): Edmond Creek and Grady Creek say no open day on closed days; the Stellako
    between the signs has no bait ticked; Littlejohn Creek, child from away: permit, then an adult or a licence; Adsett Creek on Jul 15:
    bull trout "in your possession: no more than 1". Compare the exemption lines before and after: one closed fish drops the group's line.
22. T1658, next atlas and bundle build (#1179, #1177): Kitsumkalum River's length and fish; read report.json's list of rivers whose main
    line changed, and the falls and dam distances on them. The bundle must be built again (`cut_place` has a new column); the release
    step may stop on a searched place far from every part: it names it. "Cedarvale" opens the stretch at Cedarvale.
23. T1658, on a phone at the release pass: My Spots, move a visit's day, save, and edit another visit at once: both stay (#1162);
    Bugaboo Creek's headline (#1164); Facts of Kootenay Lake Main Body (#1185); search "Revelstoke Dam" (#1177).
24. T1821, on a phone at the release pass: zoomed out over Whistler, tap the middle of Green Lake: Green Lake opens, not
    Fitzsimmons Creek. Zoomed in, a tap right on a creek's line still opens the creek.
25. T1152, on both phones at the release pass, fresh install at the largest text size: the "Before you fish" notice starts with what
    the app does, and "I understand" is reached by scrolling.
- T2103 (Conditions): on both phones, on the Conditions map, open and shut the Key: the river in the row of days stays the same. Tap Change: one sentence,
   no row of days. Open a river: Rising, Steady or Falling is under the number, whole at the largest text. Change, then Level: the box shows the level now.

## 4. Full test tier (every cloud PR)
18. CI runs only the no-data tier. Once the cloud PRs are merged, run `scripts/test-full.sh` through heavy.sh once on
    main (Tier 2: data and slow tests), and the whole `pnpm -C app check`. The full app vitest run was not seen to
    finish in #1061, #1063, #1082 or #1087.

24. T1741, T1742 (release pass, one phone of each kind): open Chehalis River on Conditions, then Facts: the purple line has no gap up to
    the lake. Open Brydges Creek from search and from a link, on Map and Facts: its line shows at once and the map does not zoom by itself. The
    same with the phone in airplane mode, with a saved spot on a small creek, and with one small lake.

25. T1845, T1850 (after the new feeds worker runs on staging): count the gauges with `"ice":true` in the staging `index.json` and open one: the
    number shows, then "Ice can make this reading too high.", with no "high" or "low". `obs.json` lists the lower Fraser gauges under `tidal`
    (only after the new `clim.json`).

26. T1851 to T1862, on a phone at the release pass: tap where a small creek meets a big river: the river opens. Wakeman River, Conditions,
    Change (or any river that rises and then falls that week): "A big rise by ..., then a fall", and blue on the map. A gauge with a water
    temperature: "Water ... °C, measured at ... PT", in °F with Imperial. The Depth map's key has no row for depth lines.
29. T1934, with the phone pass: Conditions, zoom out until all of B.C. is on the screen, drag a little. The watershed that the line of days
    names is on the screen, not under the line.
30. T1937, with the phone pass: Skagit River, Conditions, Level, a coming day. The box says "No level forecast"; the button changes to Flow on the same
    day, and nothing above the big words moves.

31. T1938, with the phone pass: any river with a gauge, Conditions. Flow | Level | Change are tabs; Now and seven days stand in one row. On a narrow phone
    the row slides, and the page's tab does not change with it. At the biggest system text no word is cut. "72 h | 1 week | Year" looks the same way.

33. T1950, with the phone pass: Vedder River, Conditions, with signal. Then airplane mode, and the phone's clock 10 hours ahead. "No signal since ...", the
    last figure with its time and no coloured dot; a coming day still has its forecast. Never "not reporting". Set the clock back after.

34. T1794, with the phone pass, both phones: open a shared link to a river's Conditions that names its gauge, and one to a tab of an unnamed stream: each
    opens on the place and tab it names. Tap a flow alert (the gauge's section opens) and a notice in the bell (the page that has it opens).

35. T1795, with the phone pass: one new install on Wi-Fi and one on mobile data: the question with its size, the download, then the map. Tap a link while
    it downloads: it opens after. With an update ready, leave the app and come back: it restarts where you were and says "Updated to ...".

27. T1859, T1868 (after Dawson's one run of `feeds-runtiming`, release pass): Facts of the Birkenhead River: Chinook dates say "Most years ..., some
    years to ...". The Quesnel lists no "North Thompson" coho. Orford River: chum in November.
    After the next run (`runs_dfo_saw`): Scotch Creek, Eagle River and the Washwash list a Foundation sockeye run; the Quesnel still no "North
    Thompson" coho, the Nanaimo no "Qualicum and Puntledge" chinook.
    The Iskut has no "Stikine-Early Timing" chinook, Babine Lake no "Bulkley/Maxan" sockeye. Slesse Creek lists DFO's coho. Takla, Owikeno, Long and
    Nitinat Lake say "Spawns in this watershed".

28. T1903, T1904 (after the feed worker's deploy, release pass): a gauge in ice: no answer for today, and none for tomorrow from that gauge. Any river, Forecast,
    then Level: the page offers Flow. M3 Creek or another river with ELF alone that rises, Change: "ELF does not know about rain or snow melt".

29. T1910. The chart files are on staging since 2026-12-26 (2,662). Again only when charts.json changes: make them (`scripts/heavy.sh charts 40 -- .venv/bin/python -m
    pipeline.bathymetry.chart_files`, about 15 minutes), then `deploy/staging/charts.sh --dry-run`, then without `--dry-run`.
    Then the app on a phone (Lillooet Lake, Facts): the small scroll icon opens "Depth charts" from the Map tab's own card; a chart lies on the lake; "White
    paper" off; "Open the chart"; Done brings the lake back with no flash of another map; in flight mode a new chart says it did not load.
    T1911, More > Offline maps: save Region 2, close the app half way and open it: it goes on. Then flight mode: a Region 2 lake's charts open, small
    pictures too. "Wi-Fi only" on and mobile data: "Waiting for Wi-Fi". Stop and Remove: "Storage used" goes down.
32. T1925, on an Android phone at the release pass: on a very weak signal (or the line cut to nothing with the phone still "online"), tap a shared
    river link in a message. After about 10 seconds the bar "The app could not open this link" stands over the map. With the signal back, the
    river opens by itself or with "Try again". Open another page first: the river does not open over it.
33. T1926, at the release pass, on a phone: open a saved spot, the three dots, "Report a problem": the form comes over the spot at once, and Back
    returns to the spot. The same from a visit of it.
34. T1927, at the release pass, on a phone and on a day the rivers move: add a visit for this morning in the evening. The flow at the top is the
    one the table shows for the visit's hour. A visit saved that way with 1.0.0 shows the same after the update.
36. T1982, at the release pass, on a phone with Units on Imperial: a visit's page: the table names °F, in and mph, and "Source and notes" > "The
    week before" has the same numbers. In flight mode a visit saved with no signal: "Refresh" says "You have no connection now."
37. T1983, at the release pass, on an iPhone with VoiceOver and an Android phone with TalkBack: Spots, a new folder with a name that is already there:
    the red line is said once. Add a visit: the chosen day is said as selected or checked.
38. T1989, at the release pass, on a phone: a saved spot with a rated visit on a river. A day with no flow forecast says "No flow forecast for this
    day. The score uses weather only, so it gives 4 stars at most." at the top of its card. With the largest text of the phone, Map, Parking and Share stand one under the other,
    and each word is whole.
48. T1956, on a phone: open Conditions on a river with a forecast, press Change, then turn the network off and set the phone's date one day ahead. The
    big answer says "than on" and the day it was made. Ten days ahead it says there is no forecast. Pick a day two days ahead, set the date one day
    on, and open the app again: the same date is still picked.
49. T1958, on a phone: save the satellite of the Similkameen (any part): the two pictures come and Download works. On the Stamp River save one part and
    open the next: no tick, "Nothing saved for this part." and the name of the saved one; save it too, and More > Offline maps lists both. Save
    Kawkawa Lake, then the Coquihalla beside it: "0 MB, uses pictures you already have", and with no internet its satellite shows.
39. T1957, on a phone: allow location, close the app fully and open it: the map opens where you are, not at Chilliwack. Turn on "Approximate" location
    (iPhone: "Precise Location" off) and tap My location: the whole circle shows, with "Your phone placed you only to about ...". Turn the exact place on
    again: the map goes to it and the line goes. Move the map with a finger first: it stays.
40. T2001, on a phone: More says "Satellite imagery: Online, or saved areas". Help: "Closed" and "Closed to salmon" have white dashes, and the Conditions
    colours end with grey, "No estimate", as the Conditions map's Key does. With Settings > Units on Imperial a river's "More about this river" line has feet.
41. T2002, on a phone: open Facts > Runs once with a good line. Close the app, set a very slow line, open Runs: the colours come after about 3 seconds.
42. T2005, on a phone: open a river's Conditions and Map on a very weak signal (or cut the line while it loads): a sentence says what is missing, with
    "Try again". Give the line back: it comes right by itself within a minute, or at once with "Try again". The same on Facts > Runs and a gauge's page.
43. T2006, on an iPhone with VoiceOver: on a river's Conditions, swipe to the chart: it is read, and its day handle moves with a swipe up or down. On
    Facts > Runs the day slider does the same, and "Runs" is said as "Runs: when fish come in from the sea".
44. T2004, in a phone's browser held sideways: Conditions and Facts show the days or the runs at the left and the map at the right. Move the Runs slider
    with a finger: the day follows. Tap a river, go back, turn the phone upright: nothing is cut off.
45. T2007, on a phone: the Rules, Conditions and Facts maps have flat tabs from edge to edge beside the Key; the chosen one is white with a coloured line
    on top. With the phone's largest text the Key stands on its own line. Turned sideways nothing is cut.
47. T2009, on a phone: open the app and at once search a town far away. When the phone finds you, the map stays at the town and only the dot is put. On a
    phone that updates from 1.0.0 with a saved part of the Fraser or the Coquihalla, that part's page says it is saved.
50. T2020, on a phone: tap My location twice (the map follows you), then switch off "Precise Location" for the app or walk deep into a building. The map stays,
    the dot turns grey and a line says when you were here. Switch it on or go out: the dot is blue again and the line goes.
51. #1456 (T2039), on an iPhone: refuse the camera, start a new spot with a name, notes and a photo, press Open Settings, turn the camera on, come back.
    The app asks "You did not finish a spot"; Keep adding opens it as it was, and Discard asks once more.
52. T2100, on both phones: search "cultus lake" with the keyboard open. Tap a row low in the list: the keyboard goes, that row stands whole at the
    list's top with Open; a second tap opens Rules. Tap a row twice fast: that same water opens, never another. Do it once at the largest text size. From
    Conditions, "thompson river" opens the Map with its parts and "Show conditions for this part".
- T2097, on both phones: open a saved spot, Add a visit, add a photo and a note, go back, press Discard. The spot's page comes back at once, and
    nothing is offered at the next start. The same for a new spot from the Spots list. The visit page names the spot at the top while the keyboard is up.
- T2098, on both phones: open a saved spot on a river. The line says Open today or Closed today as the Rules tab does, or nothing. Rules, then back:
    the spot again. Add a visit stays above the tabs while you scroll; save a visit with the phone online: "Visit saved" and the new visit are in view,
    stay there when the forecast arrives, and the page scrolls freely after. With the largest text, and with a parking place saved, no button's word is cut.
52. T2101, on a phone: open the Skeena, tap the row under its name. The list says game fish and salmon under each part. The phone's own back closes the
    list first; "Back" at the top leaves the river in one tap. Again with the largest text: no word is cut.
    Then open the window that saves the satellite picture: "Back" at the top closes that window first and keeps the river.
53. T2102, on a phone: tap the day, then a day in the calendar: it closes and the map has that day; tap the same place twice quickly: no water opens. With the phone's largest text, More, Help, start the tour: on card 4 the words scroll and Next and Skip stay in view.
    The same on a water's page. More > Help > Replay the walkthrough, card 4: three colours with words, also with a screen reader and at the largest text.
54. T2104, on both phones: from the map open Elk Lake (Vancouver Island), Facts, press Key: a bar "Depth in metres" 0 to 15 over "boat launch", also with the
    phone's largest text. Pick a depth chart and press Done: the facts are back under the map, the chart still on it. Cheslatta Lake is blue, not
    grey. On Runs, drag the handle from the last days of December: the day moves and Android does not go back.
- T2121 (Release pass, iPhone simulator, with the software keyboard): open a saved spot, Add a visit, tap the box under "What happened this day" and type
    "test". The word is whole above the purple bar, and only one Save visit is on the screen. Type six lines with Return: the line you type stays above the
    bar. Drag the page down: the keyboard and the bar go, and Save visit is at the bottom as before. The same with a new spot (step 2 "About", step 3 the
    note), at the largest text, and in the edit of a visit ("What happened this day") and of a spot ("About"). `run-ios.mjs keyboard`: spot-notes is "clear".
    Then, on either phone: Spots, Add, "+ Visit" at one spot, type a note and add a photo, Back, "+ Visit" at another spot: the form is empty. Save it: its
    page has its own words only. On the first spot's page, Add a visit: your note and photo are there.
    In a visit, Photos: choose five at once, on both phones: "Adding the photos…", then all five in the order chosen; Camera still adds one. On the
    smallest phone at the largest text, scroll step 2 of Add to its end and press Next: step 3 starts at "When were you there?".
- T2099 (Release pass, both phones): open the Fraser on one of its parts, tap the pin beside Share: the map is on that part with the river lit and
    "Water picked: Fraser River". Tap the bank beside the line: the pin stands there and the name stays. The phone's own back is the river's page, same
    part and view. Again, tap the line, Next, and save. With the largest text the pin, Share and the cross are apart and whole.

30. The data build, from `fix/T1857-gauges-of-the-right-river` (T1857, T1869, T1648, T1688, T1913). The step `gauges` measures the streams of each area
    that has a dam's gauge and a free one: note its time. The build prints `km_outside_bc`: about 200 streams; ten or none, stop. After the release:
    Lower Arrow Lake's area takes its colour from the Salmo River; the Kitsumkalum never shows a Skeena gauge; Facts of the Similkameen say
    "198 km long in B.C." and "Similkameen Falls" at 193.1; Crest Lake, Drum Lake and Harewood Pond (7.6 m) have a depth. Expect about 713 fewer
    coloured river pieces: twice that, stop. T1930: the depth lines' report says a shallow share for about 430 lakes (`shoal.said`);
    under 350 or over 500, stop. Quatse Lake says about 49 %, Humamilt Lake about 31 %.
32. T1939. Before the data build: `PYTHONPATH=. .venv/bin/python data/fetch_data.py --layers fish_observations` (a new column; the build stops without it). After the data build and
    a new run feed, Facts: the lowest part of the Fraser and Skeena lists steelhead and salmon; "Fish seen here" has far fewer "1995"; Robson River shows
    Emperor Falls and Falls of the Pool as waterfalls, each once; Buntzen Lake has no camping line.
36. T1959. The data build must not stop with "water runs down" (it names the creek if it does). After the release: Laib Creek's Map, "Flows into
    Cultus Creek" opens the part "Mouth → Laib Creek confluence", closed all year. `water_exit`: against staging, `down_part` changes for the 18 creeks
    in the ticket (and T1686's lakes, T1759's order). Courtenay River, Conditions, Level: the tide sentence. After the feed worker's next clim:
    `.venv/bin/python -m pipeline.tools.audit.tide_check --live https://data-staging.canifishthis.ca/feeds/live` says "0 missing".
46. T2008. The data build writes `age-closed` by itself (about 180 bytes; it stops if no angler closure names an age). After the release, on a phone,
    the Rules map: Idlewild Lake (Cranbrook) has red stripes and a red border over its own colour, light and dark; Salmon has none; the Key says
    "Closed to most anglers 16 and over". The web walk (`tools/request-walk.mjs`) now fetches `age-closed` with paint: cut its pin again on that
    release, and add the file to `first_paint` and `cold_load` in `contract.WEB_BUDGET` and to the first-paint list in `release-budget.test.ts`.
51. T2021. The data build writes the column `rest` of `gauge_clim` by itself (climate about 43 kB bigger, gate 1,100,000). After the release: Kootenay
    Lake at Queens Bay, alert form, Level: Middle, High and Very high give three different levels.
52. The smaller gzip of the release files (`pipeline/deliver/release/gz.py`; PR #1489, for 1.1.0, rc 3). BEFORE MERGE, on the Mac:
    `.venv/bin/pip install -r requirements.txt -c constraints.txt` (one new package, `deflate`; a cached cloud environment needs it too), then
    `.venv/bin/python -m pytest pipeline/tests/test_release_gz.py`. The next data build then says `core` about 6 % smaller for the same content.
53. T2105, the website on tablets, at the release pass. On an iPad and an Android tablet in the browser, held sideways, open the Chilliwack River:
    rules left, map right. Scroll both sides with a finger; press Facts, then Rules: the map changes at once and loads nothing again. Turn the
    tablet upright and back: the page keeps its tab. The apps do not change.
- T2123, on both phones at the release pass: More, Help, Settings: Help closes and Settings opens (one sheet after the other, on the iPhone above all).
  Facts of the Chilliwack River: number 1 is clear of the Key. Facts of Green Lake (Cariboo): tap a coloured square, its answer is under the calendar.
53. Three rule fixes for 1.1.0, rc 3 (T1675, RULINGS E98 and E99). BEFORE MERGE, on the Mac: no atlas, no tiles; `reach`, then `deliver`.
    a. The binding diff against the live reach run. Only these may move: `r5:chilko_lake` r1 to r5 and its new r7 on Big Lagoon
       (`wbk:329079713`), nothing on Chilko Lake itself; the new `kootenay_river_lower.r9` on the East Branch (`gnis:39068`) and what drains into it: Boulder, Duck, Cory,
       Drywash, Glasier, Grady, Huggard, Jock, Littlejohn, Tito, Wilds and Wittlea creeks and their unnamed side creeks. Any piece
       of the main Kootenay River, the Goat or the Moyie under r9: stop, tell the cloud. A named creek missing: tell the cloud too.
    b. The answers diff: "Dead fin fish may be used while set lining" is gone from 25 lakes (14 in Region 6, 11 in Region 7A, such as Ogston,
       Klahowya, Hobson and Wicheeda) and stays on Nilkitkwa, François, Prudhomme and Williston (Zone A).
    c. The pages of Big Lagoon (2 trout and char, no bait, no powered boats) and Chilko Lake (as before, the lagoon a note).
54. T2082, after the new feeds worker runs on staging, in COFFEE's season: in `index.json` list the gauges with `"changeUnknown":true`. Open one that is
    alone on its water, Conditions, Change: "The app cannot tell from the forecast if the river will rise or fall now.", whole at 320 px and the largest
    text. It never says there "There is no forecast for this gauge now" or "only in some months". Note how many there are.
55. T2085, after the new feeds worker runs on staging, on a cold day: in `index.json` list the gauges with `"ice":true` and no `temperatureC`. Open one in
    the app: "Ice can make this reading too high", no "Far higher than normal". Its neighbours in the list are iced or below 1 °C. None is a lake, stands
    below a dam or on the mild coast. Note how many there are.
56. T2086, on a phone with a line: add a visit for 2 days ago and one for 7 days ago to a saved spot. Both show air, wind and pressure for their hour,
    and the hours before and after are filled. No Refresh for the weather stays on their pages.
57. T2087, at the release pass, on an Android phone or emulator: Developer options > "Don't keep activities" on. Hold a finger on the map, pick the
    water, give the spot a name, a description and notes. Go to the phone's Settings and come back: the page is as you left it, on the same step, with
    the water and all the words, and nothing is asked. The same with "Add a visit" with notes and stars. Go to the phone's Home, end the app
    (`adb shell am kill` with the app's id), open it: "You did not finish a spot" comes up; Keep adding shows all of it. Save it, close the app fully
    and open it: nothing is asked. Then a new spot with notes, take a photo, accept it: the notes, name and water are there. Write down if the photo
    is there too, and if a second photo can be taken (by the picker's code, it may answer "closed" until the app is closed fully). Switch the option
    off: take a photo, go back to the first step, press "All saved spots": it asks; Discard opens the list. Close the app fully and open it: nothing is asked.
58. T2088, on a phone, profile 16 or over, a spot with a visit at Idlewild Lake (Cranbrook): no day is "Best" or "Closed". Over the days stands the
    Rules page's red warning "⚠ Closed to some anglers" with its sentence ("Angling closed to anglers 16 and over, except ..."), with and without a
    rated visit; the same sentence is on the lake's Rules page. A tap on the warning does nothing. VoiceOver or TalkBack says "Closed to some
    anglers" on each day. Look at it at the largest text size. Profile under 16: the warning is gone.
    Then profile "From outside Canada", a spot on the lower Zymoetz River (Terrace): the warning is in the quiet colour and names the weekdays and
    dates; a Friday, Saturday or Sunday is never "Best". Profile "B.C. resident": no warning.
    Then no internet and the phone's date on April 5, 2027: no day is "Closed" or "Best", there is no warning, the weather and score stay as far as
    they were fetched.
59. T2090, at the release pass, on an Android phone or emulator and an iPhone or simulator: get the app to where a data update is downloaded and ready. Open
    River A, go to another app, tap a canifishthis.ca/water/... link to River B: River B opens and the app does not restart. Go away and come back:
    now it restarts, on River B. The same with a tapped river level alert, and with the plain map open. Then tap
    https://canifishthis.ca/?browse=conditions&lat=49.1&lon=-121.9&z=9 : the Conditions map opens there.
60. T2091, at the release pass, on an Android phone or emulator and an iPhone or simulator. An update: have older data in use and newer data on the
    server, open the app on Wi-Fi so that the update starts, go to the home screen before it ends (do not swipe the app away) and wait for the
    download. Let the phone end the app (Android: `adb shell am kill <package>`), turn on airplane mode, open it: the new data is in use and
    "Updated to ..." shows once. The same with a fresh install: it sets up and opens, with no "The first start needs a connection". Then on mobile data
    only, set to wait for Wi-Fi: the bell says "New regulations waiting for Wi-Fi". Close the app, airplane mode, open it: the bell still says so.
61. T2092, on a phone: on the Rules map pick tomorrow, press Home, and open the app the next day (or set the phone's date one day on): the day button
    says "Today" and a river's page too. Then pick a day gone by and do the same: that day stays.
62. T2094. After the merge, make the depth chart files again and upload them to staging: the commands are in the ticket, "On the Mac, after the
    merge" (first delete the six sheets' old files). `--check` says "2656 charts, whole". Then on a phone on staging, Facts of Upper Arrow, Lower
    Arrow, Whitesail and Clowhom Lake offer no printed chart; Tahtsa Lake still does. Production's charts: only Dawson.
63. T2095, at the release pass, on an Android phone or emulator and an iPhone or simulator. Open the app on Wi-Fi, then airplane mode, and set the
    phone's date two days ahead. Open a water that is open: one box says "In-season changes and DFO closures last checked" with the day, Try again
    and two source links; nothing is cut at the largest text size. Put the date back, airplane mode off, press Try again: the box is gone.
64. T2096, at the release pass, on an Android phone or emulator and an iPhone or simulator: open https://canifishthis.ca/?regs=gnis:99999999 . One page says
    "The app does not have this water", with Search and Map and no tabs. Search opens the map with search open; Map opens the map. Open the link once
    more while a data update is downloaded and not in use yet: the page also says "New data is waiting. It may have this water." With the largest
    text the words and both buttons are whole.
65. T2106. After the new feeds worker runs on staging: `index.json` has `forecastOldestAt`, the oldest of the newest CLEVER, COFFEE and ELF runs. More,
    "River forecasts" says that age, not the newest run's; when that run is past its working day the row says "Likely out of date".
66. T2108, at the release pass, on an iPhone simulator: open a river with a gauge, then its Conditions map, and zoom in until the gauge's reading shows. It
    stands in a filled box with a thin edge and round corners, and the whole text is inside. On a river's Rules map tap a part with a boundary: the
    boundary's label stands in a square box with a dark edge. Both look the same size as on Android, in light and dark. The app's log
    (`xcrun simctl spawn booted log stream | grep stretch`) has no line "expected stretchX area lies within an image".
67. T2109, at the release pass, on an Android phone or emulator and an iPhone or simulator: refuse location for the app, then tap My location on the map.
    One box holds the reason and, under it, "Open Settings" (nothing stands on the map under the box). "Open Settings" opens the app's page in Settings.
    Back in the app, a tap on the words closes the box. Also with the largest text, and with TalkBack or VoiceOver: both parts can be reached.
68. T2110, at the release pass, on a phone: Fraser River near Prince George (a part whose estimate uses gauge 08KA004), Conditions, open "Sources and notes".
    Over each reason stands a name, such as "Fraser River at Hansard", and no code. The title of the gauge's box is a name too.
69. T2111. BEFORE December 31, evening: deploy the feeds worker to staging (`deploy/staging/feeds.sh`; it runs the new tests, which play New Year). Then
    `curl -s https://data-staging.canifishthis.ca/feeds/live/08MH001.json | jq '[(.daily|length), .daily[0][0], .lastYear]'`: about 365 days from
    2026-01-01, and null (the new list starts only in January). Check it once more after the next scheduled run; `/status` has no failed gauge job.
    On January 1 after the first reading, staging and production: `jq '[.daily[0][0], (.lastYear|length), .lastYear[0][0], .lastYear[-1][0]]'` gives
    2026-12-01, about 334, 2026-01-01, 2026-11-30. From February 1: about 365, to 2026-12-31. 07FD001 has no level there before 2026-08-05.
    The line in the app, before January: after `scripts/dev-build.sh`, on the local feed (never staging), make this year's days last year's:
    `cd data/generated/gauges/feeds && cp 08MH001.json /tmp/ && jq -c '.lastYear = [.daily[] | .[0] |= sub("^2026"; "2025") | .[2] |= (if . then . * 1.5 else . end)] | del(.priorYears[]?["2025"])' /tmp/08MH001.json > 08MH001.json`
    Open that gauge in the local app, Year, flow: the 2025 line is there, half as high again as this year's. Then `cp /tmp/08MH001.json .` puts it back.
70. T2112, at the release pass, on an Android phone or emulator and an iPhone or simulator: More > Offline maps > Depth charts by region, save region 4: it
    reaches the end and is saved. Save region 2, close the app half way, open it and go on: it ends. Airplane mode: a chart of a lake there opens.
71. T2140, rules of side creeks and fish as bait. AFTER rc 3 is built, BEFORE MERGE, on the Mac: a NEW ATLAS beside the live one first (two
       Bull River cuts change kind, which the reach run reads from the atlas), then `reach`, then `deliver`; the tiles should not change.
    a. The binding diff against the live reach run. Only these may move: `serpentine_river` gains Fleetwood Creek and two unnamed creeks (blue
       lines 356161149, 356287600, 356261871) and no ditch; `kootenay_lake_tributaries.r1` loses the East Branch (`gnis:39068`) and what
       drains into it; `liard_river_watershed.r1` to `r3` gain the border pieces of Petitot River (`gnis:20973`) and Sleigh Creek
       (`gnis:36937`); `bull_river.r1` loses Galbraith and Van creeks and what is above them and `bull_river.r2` gains the same;
       `burnt_bridge_creek` loses Sitkatapa Creek and what is above it and the Atnarko/Bella Coola rules on tributaries gain it;
       `thin_ice.r1` and `r2` (page 64, "Inga and Sundance lakes", a warning, no closure) gain the west Sundance lake (`lake:329473885`), which
       page 66's own thin ice row is on already. No licence
       moves, no DFO place, no steelhead water, and Mahood Creek stays as it was. Anything else: stop, tell the cloud.
    b. The answers diff: "Fish" as bait turns to not allowed on six stretches (two of the Fraser, the lowest Nechako, McMillan,
       Chichouyenily and Mugaha creeks) and nowhere else. (On a lake where a bait ban is lifted, insects could turn too: tell the cloud.)
       And two waters get new words: Nicola River (`gnis:39400`, bull trout: "then closed for bull trout") and Little River (`gnis:33426`,
       "then closed for brown trout and cutthroat trout"). No other line may change from "closed to trout and char". On Kuthai Lake chinook
       and coho read "check DFO" from April 1 to May 14, and on the Silver Salmon River below it coho does; the other salmon stay closed
       (T2147; the river needs the final build). Muskwa River and the Liard's other waters keep page 63 as their source (T2140): the trial
       build moved about 181,000 stretches to "p.65 (this water)"; that line of the diff must be gone.
    c. The list of changed stretches with their section numbers, as for PR 1498, for the owner's maps.
    d. Robertson Creek's side channel (RULINGS T30; added after the trial build): `stamp_river.r2` gains the one piece `354088911:164` and nothing
       else, no lake and no creek above one. Any other rule, DFO place, licence or steelhead water that gains it: stop, tell the cloud.
       The page: March 1, both parts of Robertson Creek say closed until May 1.
72. T2158, before rc 4 goes out, on an Android phone (emulator if none) and an iPhone or simulator, on staging's data:
    a. Fraser River, any part, the download button on the map, "Save satellite": the map frames the whole river, "Whole river: 0 km to 1308 km" (about), Standard is
       chosen. Note the seconds until the rings show, and until the size shows. The app answers meanwhile (Cancel works).
    b. Slide each end on the bar, also up and down a little: the window does not scroll, the ring on the map moves with it. Drag a ring on the map: the bar follows.
    c. Choose Close-up: 5.3 GB. On a phone with less free: the red box says how much over, Download is grey; closer ends turn it on.
    d. Save about 100 km of it in Standard to the end. The tick shows on a part the stretch runs into, not on one far from it. "Save another part" opens the ends on it.
    e. Columbia River: no line is drawn across the Arrow Lakes. A creek of one part (Mamquam River) starts on Close-up, as before.
    f. A screen reader: each end is read with its km and moves 1 km with the adjust gesture.
    g. The Back swipe (Android, gestures on, also with the Back area at its widest): slides from each end of the bar, and from a ring moved to the map's edge, slide and never
       close the window; a swipe from the edge above or below the bar still goes back. iPhone: the same from the left end.
73. T2164, release pass, on a phone: Conditions, Change, near Manning Park, dark and light: rivers with little change, their gauge dots, the Key and the
    zoomed-out areas are teal in dark and dark green in light.

73. T2122, on the Android test phone and an iPhone or simulator: Layers, Fish obstacles on, Chilliwack at about z12. The falls and culvert marks are about
    14 to 16 dp across, as on the website, not specks; a tap on one opens its sheet; off takes them away. The boat launch and dock marks of a lake's Facts
    are the size they were in rc 4.
74. T1910, the second round. First `brew install jbig2enc`, then `scripts/heavy.sh charts 40 -- .venv/bin/python -m pipeline.bathymetry.chart_files --fresh`, then `deploy/staging/charts.sh`.
    Say the sizes it prints (before: map about 145 MB). On an Android phone and an iPhone or simulator, on staging's data:
    a. "Open the chart" on Buntzen Lake and Babine Lake: the page shows (it is packed another way, JBIG2), and a pinch goes to 8 times. The rule book still stops at 3.
    b. Buntzen Lake's 1979 chart on the map is as sharp as its PDF, white paper on and off, and no slower to come. A chart opened before the upload is the new one.
    c. Babine Lake: the chart lies on the map, its shore on ours, and its name says metres.
    d. Facts, Depth and Stocked, zoomed out: every number stands inside its box, with one, two and three digits, also with the phone's largest text.
    e. Indoors for a few minutes with the location on: no "Weak GPS signal" unless the place stays rough for half a minute.
    f. A stocked lake (Buntzen): the scale from Now to 10 years, also with the phone's largest text.
75. T1796, on the Android test phone and an iPhone or simulator, a build with the names: Rules at Chilliwack River, zoom 11 to 14. Diamonds from 11 (about 12 dp
    across, not specks), names beside them from 12, light, dark and satellite. A pinch hides them and they come back. Layers, River place names off takes them
    away at once, on brings them back, also after a theme change. The Key's row is there only while close in. Airplane mode: they still draw.
76. T2168, on the Android test phone, with the Back button and with the edge gesture: open a river from the map (Rules), scroll down, tap Map, Back: the Rules
    again, at the same place; Back: the map. Rules, Conditions, Map, then Back twice: Conditions, then the map. On the Map pick another part, Back: the Rules of
    that part. The ‹ on the Map leaves the water in one tap. On a lake's Facts with its map, Back to Rules and out again: no flash of the wrong map.
    Search, open the Fraser River: its Map with the list of parts open. Back once: the browse map. Again, pick a part from that list, Back once: the browse map.
    Again, close the list and open it: Back closes it, Back leaves. On its Rules, "Other parts have different rules", Back: the list closes, Back: the Rules.
    iPhone or simulator: the same with the left-edge swipe; the page comes back whole, not part-way across.
77. T1910, the follow-up of line 74, after `chart_files --fresh` and `deploy/staging/charts.sh`, on the Android test phone and an iPhone or simulator, a build with it:
    a. Babine Lake: the chart follows the shore, also at Lakehead in the south and at the north end. Nilkitkwa Lake: the entire 1964 sheet, in the same place.
    b. The scroll icon is under Layers, clear of the Mapbox logo; with a chart on, its bar is there too.
    c. A thin see-through pink line on the lake's edge over the chart (Buntzen): white paper on and off, light and dark. It goes with the chart.
78. No hidden Chrome is left behind (`app/tools/chrome-run.mjs`), before merge, in `app/`, with the owner's own Chrome open throughout:
    a. `node tools/smoke-staging.mjs --chrome` says Chrome starts. Then `ps -axww -o command= | grep -c 'user-data-di[r]=.*regs-web-'` is 0.
    b. Start `npx vitest run tools/regs-wide-layout.test.ts` and press Ctrl-C while it runs; again, and `kill -9` its
       `wide-measure.mjs` by number. About 5 s after each, the count is 0 and the owner's Chrome is still open.
    c. `node tools/label-shots.mjs --out <scratch> --places osoyoos --zooms 9 --themes light` writes its picture; the same count with `label-shots-` is 0.
79. T1796, release pass, on the Android test phone and an iPhone or simulator: Conditions, Flow, centre -121.842, 49.0667, zoom 11, River place names on: the
    small teal flow arrow on the Chilliwack near -121.804, 49.080 is drawn beside the diamonds, and "Chilliwack River Park" is named. With Fish obstacles on,
    the dam mark at the outlet of Cowichan Lake shows over the diamond. Names beside the diamonds from 12. A pinch hides both and they come back; the switch
    takes both away and brings both back, also after a theme change.
80. T542, the test bed never reads an earlier screen. BEFORE MERGE, on the branch's last commit, rc.5's test-bed APK kept (only the tools changed). It puts a false
    "unfinished spot" dump on the phone first, then runs the speed step's first bench on its own (it waits for the new install's download; the suites do not) and three suites; all pass, and no finding says an unfinished spot was discarded:
    `TESTBED_AVD=n1_pixel scripts/heavy.sh t542 30 -- bash app/tools/testbed/session.sh --allow-stale "only the test bed changed since the APK" --max-min 90 -- bash -c
    'adb -s "$TESTBED_SERIAL" shell "echo \"<hierarchy><node resource-id=\\\"unfinished-spot\\\" /></hierarchy>\" > /sdcard/tb-dump.xml"; node app/tools/testbed/run.mjs tab-times --no-r2; node app/tools/testbed/run.mjs water-nav gestures saved-spots --no-r2 --keep-going'`
    (The old tools on release/1.1.0 fail two `gestures` steps too, "no map on screen".) Say how many `[screen] ... read through maestro hierarchy` lines it printed, and whether the run took longer than rc.5's.
81. T542, the follow-up of line 80: a screen nobody can read is no longer "no words". BEFORE MERGE, on its branch's last commit, with the same kept APK. Both pass:
    `TESTBED_AVD=n1_pixel scripts/heavy.sh t542b 30 -- bash app/tools/testbed/session.sh --allow-stale "only the test bed changed since the APK" --max-min 30 -- bash -c
    'node app/tools/testbed/run.mjs new-screens --no-r2 && node app/tools/testbed/explore.mjs'`
    Say how many `the screen could not be read` lines it printed.
82. T542, the same on the iPhone: a screen Maestro could not read is no longer "no words". BEFORE MERGE, on its branch's last commit, with the newest simulator build
    already on the Mac (only the tools changed; no `--build`; `app/dist/ios-sim/` must be in the checkout it runs from: copy it there). First a Maestro that always
    fails must print `ok: ScreenUnread`, then the four pass (offline's second step ends with `Simulate offline: on`; modal-back may skip its photo step without a saved "kb probe" spot):
    `scripts/heavy.sh t542c 30 -- bash app/tools/testbed/session-ios.sh --max-min 60 -- bash -c '
    MAESTRO_BIN=/usr/bin/false node -e "import(\"./app/tools/testbed/lib/device-ios.mjs\").then((d) => { d.screenText(); console.log(\"BAD: an answer\"); }).catch((e) => console.log(\"ok:\", e.constructor.name, e.message))" &&
    node app/tools/testbed/run-ios.mjs tap-water offline pdf modal-back'`
    Say how many `[screen] not read` lines it printed, and which reason they gave.
83. T542, two suites that looked for words the app no longer says. BEFORE MERGE, on its branch's last commit, with the newest test-bed APK and simulator build on the Mac,
    both in the checkout it runs from (`app/tools/testbed/out/`, `app/dist/ios-sim/`: copy them there).
    `gestures` passes all its steps (the pinch may say "not driven" on a Google Play image), `route-scroll` passes as before:
    `TESTBED_AVD=n1_pixel scripts/heavy.sh t542d 30 -- bash app/tools/testbed/session.sh --allow-stale "only the test bed changed since the APK" --max-min 60 -- bash -c '
    node app/tools/testbed/run.mjs tab-times --no-r2; node app/tools/testbed/run.mjs gestures route-scroll --no-r2 --keep-going'`
    In `T300-mapview-a.png` and `T300-route-a.png` the box named in the step's note is the map. iPhone: both pass (modal-back may skip its photo step), About and Help say CLOSED:
    `scripts/heavy.sh t542e 30 -- bash app/tools/testbed/session-ios.sh --max-min 45 -- node app/tools/testbed/run-ios.mjs first-open modal-back`
84. T2200, lakes of one name as one search result. BEFORE MERGE, a build of its branch's last commit on an Android phone or emulator and the iPhone simulator, on staging's data. Search "jennings lakes": one row,
    "72 lakes · Skeena · 126 km W of Lower Post · MU 6-25". Tap it: all the lakes are lit and in view, the row has Open, and under it "Show all 72 lakes". Press that: the lakes by size (897 ha, 36 ha, 31 ha), the list still at the group's row.
    Tap "36 ha": the map goes to that lake alone and the list does not jump; its Open opens it. Back, search again, tap the group twice quickly: the biggest lake opens. Scroll to the last of the 72 and tap it: it is lit and stays in view.
    After a fresh start, type "jennings lakes" and tap a row in the middle at once, before the rows become one: that lake stays picked with its Open
    in view as the group forms (say if it could not be done that fast). Search "moose lake" and then "twin lakes", and tap a "N lakes" row far down the list: that row moves to the top of the list with its Open and "Show all" in view, and the list never
    jumps to its first row; then tap another such row lower down: the same. Search "dina lakes": three rows, one of them "14 lakes". Search "banks lakes" with the map on Salmon: two rows (14 and 3 lakes). With the largest text no word is cut. Say how long the 72 rows show before they become one (they should hardly be seen).
85. T2203, five small faults. BEFORE MERGE, a build of its branch's last commit on an Android phone or emulator and the iPhone simulator, on staging's data.
    Back on Rules: open a river with nearby waters at its foot, scroll to the very foot, tap a nearby water, scroll a little, then Back: the first river is at its foot again, not at the top. The same from the middle of the page, and with the Android back button.
    Back on Conditions: scroll down, open a gauge's page or another gauge's reading, then Back: the page is where it was. Open a third water: it starts at its top. Scroll at once after Back: the page follows the finger and does not jump.
    Search: open it and type "lake" while the keyboard comes up, then scroll to the end: the last row stops just above the keyboard, never an empty list. Close the keyboard: the last row stops at the foot of the sheet. Again after a second opening.
    Saved reading: on a river's Conditions go to airplane mode, close and start the app, and open the river: "Reading saved on this device" shows. Airplane mode off: the line goes within about 10 seconds with no touch.
    A wide browser window, a river's Conditions beside the map: scroll down, step to the next part and back: the page stays where it stands.
86. T2205, the Licence section as two cards. Seen on both phones on 2027-01-02 (the Mac, 1a5b598d1, staging's data): all of it holds but the last line, which nobody has heard. Open Vedder River, Rules, Licence: "You need" and "Also, only if…" are two cards with a hard shadow; each price stands at the right with
    "a year" under it, and the steelhead, sturgeon and salmon rows have a fish picture. Open "Lower price, or no licence needed" and "If you are guiding other anglers": the card grows and no word is cut. Yakoun River on a day in
    January: the stamp's row says "Dec 1–Apr 30 (applies today)". Pick "From outside Canada", then "Under 16": each document has its price on its own line. With the largest text the prices stand under the names and nothing is cut.
    VoiceOver or TalkBack reads a row as its name, then when, then the prices.
87. T2207, five faults of Conditions. BEFORE MERGE, a build of its branch's last commit on an Android phone or emulator and the iPhone simulator, on staging's data. (a) Search "Blue River", open the gauge
    "Blue River Near Blue River": over the chart stands "The app is not sure of this forecast. It starts far from today's reading." If its forecast has moved closer since, take any gauge whose first
    forecast day is far from its reading. (b) Conditions map, zoom to Squamish, press the last day on which the lower Squamish is coloured, then tap that river near the harbour: its page lists that day with the
    same word. (c) Conditions map over Vancouver Island, press the day that wears an arrow: the arrows of that day stay, also on the button, and the line counts those rivers; press the day after: they go.
    (d) Clear the app's data or install anew, open Chilliwack River > Conditions on a slow line: a loading sign, then "Flow now"; never "Estimate for this spot" first. No word is cut with the largest text on (a).
    (e) Conditions map on a place with an unsure day (North Thompson near Blue River on 2027-01-02): those days wear a "?", and under the days stands "? Forecast unsure"; also with the largest text.
88. T2210, the clarity question. Release pass. (a) Any river > Conditions > "At the river? Tell us how clear it is", press Stained, then "See down to", and type 1200: with the keyboard up the
    wide "Done" can be seen and is pale, and "1 to 1000 cm" stands beside the number; change it to 80, press Done: the tile says "80 cm". (b) On a very slow line (not airplane mode) press Send: after about
    three seconds "Thank you. Sent when you are online."; give the line back: it becomes "Thank you." without a press. (c) Spots, a visit of this week on a river: its clarity is five drops, empty for
    clear; "Tell us", Send; then Edit, another drop, Save: "Tell us" is back. With the largest text the drops stand in rows and no word is cut.
89. T2211, seven fixes of the screens audit. BEFORE MERGE, a build of its branch's last commit on an Android phone or emulator and the iPhone simulator, on staging's data.
    (a) Conditions, over the Fraser Valley: press each day in turn. The day buttons never move up or down. River names with arrows read as one label ("Chehalis Wed"). Press "rivers rise a lot": the grey patch says "Other rivers".
    (b) Layers > Private land on, then Key on Conditions: the private land sample looks like the land on the map, and the key names Gauge and Not fishable. Facts > Runs: lakes are as strong as rivers.
    (c) Open Vedder River > Facts, and then > Map: "No entry or no fishing" stands under the small map, and at the foot of the Map tab; it goes when you zoom in where no such land is in view. Open the small map to full size: same. The map never swings or closes the app (iPhone).
    (d) Cultus Lake > Facts: one press on Chart lays the chart on the map. A second press opens the list where a lake has more than one.
    (e) Search "fraser river gauge": "Show all 19 gauges" (the number may differ), open one, go back with the phone's Back and with the page's own: both return to the list.
    (f) No signal after a clean start: Conditions says "Could not load the river readings" with Try again; Facts > Stocked says "The app could not load the stocked fish". Largest text: no word is cut in (a) to (f).
    Seen on both phones on 2027-01-02 (the Mac, a build that holds 1f45206c83): (a) to (e), and (f) on Android. On 8918185529 (the Mac, the same day): (g) on Android, (h) on both, (i) on both without the
    framing below, (j) on Android without the chart list. Left, on 11af2abae3 or later: the framing in (i), and the chart list in (j).
    (g) Android: start with no saved readings and no signal, open Conditions, give the signal back, press "Try again": rivers and gauge dots have their colours for "Now" within seconds.
    (h) Search "fraser river", "Show all", scroll far down, open a gauge, Back: the same rows. Both phones.
    (i) Small phone, largest text: Vedder River and Cultus Lake > Map: "No entry or no fishing" is whole, near the map's foot, over the Mapbox logo. On a low map the river stands above it. On 360 x 640
        points at twice the text size the river is framed as before, partly under it, and never zooms out to the coast (it did on 11af2abae3). Move
        the map: it stays where you put it, and never swings or closes the app (iPhone).
    (j) On a slow line, if it is easy: Conditions says "Still loading" in the card after 5 seconds (the days go up once by that line, about 44 points: known, left as it is); Cultus Lake > Facts > Chart opens the list with "opening", and the list stays open
        when the chart is there, until Done.
90. T2212, the Facts page's six groups of faults. A build of its commit on both phones, staging's data. (a) Largest text: Vedder River > Facts > "Fish here": a year with no room beside the name stands whole under it. (b) Normal text:
    Cowichan River > Facts: "How far fish can swim up" or "Along the river" has no black stop bar; in "Salmon and steelhead" some days are pale and the key says "Some years". (c) Same page, the small map: in a dot with two numbers
    (10 or more, on a river with many places, e.g. Fraser River) both numbers are inside the dot. (d) Vedder River > Facts > "Insect hatches": each row ends with its months and the bars have full colours. (e) Reginald Lake > Facts:
    "Years stocked, by month" over the bars; open it: "All sizes" is chosen; under "Fish here" the rainbow trout says "stocked 2026". (f) Conditions map: the eight days stand in one row. A gauge's page: "Chart | Table" and the year buttons stand in one row, no word cut. With VoiceOver or TalkBack an insect's row says its months.
91. T2213, nine faults of Conditions and the gauge pages. BEFORE MERGE, a build of its branch's last commit on an Android phone or emulator and the iPhone simulator, on staging's data. (a) Search "Steveston", open the gauge: the big
    number is the average, "Level now" stands under it, and there is no chart with five steps. (b) Search "Kingcome", open the river, Conditions: "No gauge here fits this part of the river. The app uses nearby rivers.", and right under
    the word the row "Best gauge to check". (c) Vedder River, Conditions, press "3 gauges": each row has bars and a word, no per cent. (d) A gauge with a red line: with the largest text no word of it is cut, and in the table "Today" fits its
    column where that row is there. (e) Any gauge's page: the button "Open on the website" is still there and opens the browser. (f) Conditions map, press "Forecast": the list begins with the name of one area. The lines below dams
    (Capilano at Canyon) need staging's feeds worker of this branch.
92. T2217 (its first commits say T2214), a lower Facts map on a small phone. BEFORE MERGE, a build of its commit on staging's data, on a screen lower than 700 points (an iPhone SE simulator, 667 points; an Android emulator at 360 x 640). (a) Okanagan Lake > Facts:
    the map with its key takes at most 40% of the screen, the whole lake is in view, no word of the key is cut, and the map does not change its height while the page opens. Scroll: it stays on top. (b) Vedder River > Facts: the same. (c) Largest
    text: the same lake, the map is still there and the key whole. (d) The usual tall phone: Okanagan Lake's map is as high as before.

## Nothing to test
#1062 (shot on staging), #1068 and the regs audits (report only), #1075, #1079, #1085 (docs, except line 7).
The tests for deliberate breaks (T1041, new test files only): their logic ran in the cloud.
