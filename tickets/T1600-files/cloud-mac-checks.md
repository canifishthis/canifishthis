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

3a. #1132 (T1645, salmon notices): on staging run `deploy/staging/feeds.sh`, then `deploy/staging/sync-inputs.sh`, and
   wait for (or start) one DFO run. In the Salmon view, Kuthai Lake and Atlin Lake show the card "A DFO
   rule to check on this water" with the notice's number and dates. Their answers and the feed's `locations` are unchanged.

4. #1087 (T1164, crash/3): deploy the staging and production feeds worker before any app build that sends crash/3
   reaches anyone. An old worker answers 400 and the report is dropped. Production is the owner's (A7).
- T1493 (staging deploys, branch `claude/project-thread-mldurl`): `deploy/staging/site-all.sh --dry-run` on the release branch or
   main. It says "site gate: this tree is app …" and ends in the dry run of wrangler 4.171.1. Nothing is deployed.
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
- T1800, the closures answered on the findings page (the same branch and the same new atlas). The registry holds `wsc:100-046202-028692` (Thompson Creek), `wbk:329520687`,
   `wbk:329522178`, `zymoetz__transmission_line_crossing_6_km`, `zymoetz__top_of_lower_gorge` and `thompson_creek__northrop_spawning_channel`;
   line 355993381 runs to about 1,884 m. Binding diff, only these: the Zymoetz and its creeks gain `zymoetz_river.r3` from 6.1 to 18.3 km and
   `.r2` from 6.1 to 8.4 km; Thompson Creek above 84 m and its branch 356315359 gain `stave_river.r2`; the two lakes gain the Bluey row; Seton Lake and
   Morice Lake gain one note each, no creek does; Skookumchuck Creek
   gains `skookumchuck_creek.r1` from 28,427 to 29,579 m, the mainstem only; the Halfway River
   `halfway_river.r1` from 12,421 to 13,338 m; the Illecillewaet River `illecillewaet_river.r1` from 38,481 to 39,674 m; the Campbell River
   `campbell_river.r2` is on 36,026 to 35,926 m, the dam's cut IS the end of Upper Campbell Lake (no piece above it), and 35,881 to 36,026 m
   gains the two rules that start at the dam; the Puntledge `puntledge_river.r2` goes down to 6,801 m (was 7,009 m).
   The Wigwam's line is at 22,684 m: the river to 26,352 m, its creeks there and Bighorn Creek (`gnis:12449`) with its side creeks gain
   `wigwam_river_upstream_km42.r1` to `.r3`; the river there leaves `wigwam_river_downstream_km42.*`, and the creeks that join it between
   22,684 and 26,352 m leave `elk_river_s_tributaries.r1` to `.r4`; the classified-water pins of the two rows move by
   the same metres (read the diff, then write them). The Somass is tidal up to 5,712 m (was 5,521 m): `somass_river.r1` and DFO's three
   places start there, and the pool below reads tidal. Gauge 08HB017 is about 120 m from the new end: see on which side it falls.
   The later answers, only these: `atnarko_bella_coola_rivers.r9b` on the South Atnarko, and its creeks go from `.r9` to `.r9b`; `wbk:329459458` gains the Vaseux row; the
   Rancheria row gains the Little Rancheria, Big (about 685 km with its creeks), Tootsee, Freer, Alan and Carlick creeks; the Flathead's
   tributaries row gains the 451 sections of T1279 (Sage, Kishinena, Starvation, Elder, Calder) and a few more (North Kintla 14 km, three small streams 2 km); the
   Similkameen gains up to nine creeks, 47 km, and no other river gains any (list `border_mouths`: each line must end at the 49th parallel); Hays Creek is
   tidal up to 135 m; the Nass gains `nass_river.r2b` between two cuts, no creek does; the Ash cut is at 5,384 m; the Kitimat hatchery cut at 6,265 m, for our row and DFO's;
   the Sooke is closed at 7,285-7,385 m only; the Anzac creek 359459130 is closed Aug 15-Mar 31; Tenas Lake releases steelhead and asks for the stamp.
   Run `test_northrop_side_channel.py`: the Stave feeds the Ruskin channel's head and is never its tributary.
   `app/conformance/src/regs/waterGroup.fixture.test.ts` ("seven parts", the old Zymoetz label) follows its rebuilt fixture.
- T1801 (same branch): the bundle prints "2 closed lake parts drawn" and the salmon file holds `lp` with both. On the Game fish map Morice
   Lake's outlet is red on any day; Seton Lake's arm above the dam is red on Apr 1 and May 31, not on Mar 31 or Jun 1. Neither shows on the
   Salmon map. Look on web, iPhone and Android, light and dark. A tap on the red opens the lake.
   `answers_diff` does not compare `lp`: read the two shapes and their days in the salmon file.


## 2. At the next data or tile build (merged; check when the build runs)

### Shared
5. #1059 (T1125 item 3): the reach run prints the one-bank tally, and report.json holds `dfo_one_bank` with the same
   numbers.
6. #1063 (T1469): the rebuilt tiles carry the big-lake name points from z13. Measure the z12 tile size (AGENTS 42:
   T1438 says z12 is already the heaviest).
7. #1085 (T797): read E6 on the live data. The sweep set its status without checking it.
- T1710: the first atlas promote may refuse a cut the build used to call made: read each one listed. The first release says
  "NOT COMPARED" for three lists, once. Neither is a fault of the build.

## 3. Release pass (phone and web; these do not block a merge)

### Shared (both apps)
8. #1082 (search): search a misspelt water ("Squamsh"). The waters come first and "Where rules change" sits below
   them, on the phone and on the web.
9. #1061, #1063, #1064, #1065: T1600 lines 69-73 (part link, More rows, small maps, start link hold, big-lake names).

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

### Mobile app
- T1749: save Cultus Lake (Map tab, "Save satellite for offline"), then airplane mode and the Corridors layer: the satellite fills
   the whole lake inside one outline, with no plain patch or line in the middle. The same on Harrison Lake, on iPhone and Android.
12. #1083 (T558): in airplane mode, send a report. It reads "sent later", stays through an app restart and sends
    once back online. The What happened box stops at 4000 characters.
13. #1087 (T1164): a screen fault with TalkBack and with VoiceOver on. The focus does not jump (the phone is unchanged).
14. #1065 (T1338): an Android backup and restore keeps the spots, and the old `spots.spots` file is not in the backup.
- T1073 (Update only when the store's build reads the new data): Play Internal, a phone two builds behind, a staging
   manifest that asks for the newest app. While Play offers the middle build, the bell says "not available for your
   phone yet" with no Update. When Play offers the newest, Update is there and installs. Close the app during that
   update and open it again: Update is still there and resumes it.
15. #1059 (T1125 item 4): on the Nakina, the north bank shows no stripe and no card line while DFO lists no rules for it.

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
    T1682, any phone, once: open a lake with a depth chart from Rules, Facts, "Show on map": the Runs tab opens on that lake. With the same
    lake's Facts open, tap a link to a gauge's page: the gauge's page opens.

19. T1658, before #1167 merges: its three steps on an emulator (empty `release/current`, then one file in `release/data/`): the app opens.
20. T1658, after #1165 and #1166 merge: deploy the feeds worker. The next run keeps the salmon warnings and reads the in-season page.
21. T1658, next data build (#1175, #1176, #1178, #1187): Edmond Creek and Grady Creek say no open day on closed days; the Stellako
    between the signs has no bait ticked; Littlejohn Creek, child from away: permit, then an adult or a licence; Adsett Creek on Jul 15:
    bull trout "in your possession: no more than 1". Compare the exemption lines before and after: one closed fish drops the group's line.
22. T1658, next atlas and bundle build (#1179, #1177): Kitsumkalum River's length and fish; read report.json's list of rivers whose main
    line changed, and the falls and dam distances on them. The bundle must be built again (`cut_place` has a new column); the release
    step may stop on a searched place far from every part: it names it. "Cedarvale" opens the stretch at Cedarvale.
23. T1658, on a phone at the release pass: My Spots, move a visit's day, save, and edit another visit at once: both stay (#1162);
    Bugaboo Creek's headline (#1164); Facts of Kootenay Lake Main Body (#1185); search "Revelstoke Dam" (#1177).

## 4. Full test tier (every cloud PR)
18. CI runs only the no-data tier. Once the cloud PRs are merged, run `scripts/test-full.sh` through heavy.sh once on
    main (Tier 2: data and slow tests), and the whole `pnpm -C app check`. The full app vitest run was not seen to
    finish in #1061, #1063, #1082 or #1087.

## Nothing to test
#1062 (shot on staging), #1068 and the regs audits (report only), #1075, #1079, #1085 (docs, except line 7).
The tests for deliberate breaks (T1041, new test files only): their logic ran in the cloud.
