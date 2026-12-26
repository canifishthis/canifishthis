# T1606: how the 1.1.0 data branch was joined (cloud, 2026-12-24)

One branch holds every data-build pull request, so the Mac only builds. One merge commit each, in this order: #1135, #1141, #1224,
#1207, #1247, #1275, #1256, #1255, #1181, #1233, #1264, #1268, `fix/T1759-river-parts-in-order` (T1759, T1870), then main, then
`fix/T1874-stored-answers` (T1874, five sentences; no clash, built on this branch with its own second review), then
`fix/T1871-inches` (T1871, Dawson's yes of December 24 on the list of inches), then `fix/T1876-creeks-count-like-their-river` (T1876, his yes too), then
`fix/T1913-chart-ponds` (T1913: three charted ponds get their names; the atlas already draws all four; no added lake; own second review).
Then `fix/T1857-gauges-of-the-right-river` (T1857, T1869, T1648, T1688 and T1858; no clash; own second review).
Then
`fix/T1881-words-for-the-data-build` (T1880, T1881, T1883 to T1885, T1887, T1888; own second review; only the mini release clashed), then main.
Then the lake names for stocked lakes (T200: 17 lakes, chart links; no clash; own second review; compared row by row: nothing else changed), then main.
Then `fix/T1930-shallow-part-from-the-lines` (T1930, T1931; no clash; own second review), then main with #1318 and #1320, then four
more lake names, one taken off a pond, and the OpenStreetMap record of the names (T200, q-words-101; own second review).
T1921 (park names, #1322) came with main after that.
Then `fix/T1940-where-the-class-comes-from` (T1940, T1941, T1942; no clash; own second review), then main (#1321, #1326, #1329).
Then #1224 again at 9aa779317 (T1806 rounds 2 and up, T1807 Weaver Creek, T1808 three sea pieces), then main (#1335, #1332, #1331, #1327, #1324, #1328, #1325).
The 17 small lagoons stay lakes (his answer, December 24).
Then main (#1337) and #1339 (T1939, five facts fixes) and its park names, at d08ad0fd8; #1224 to 1bde02470 (three shapes that are no lakes, `not_water.json`; Wyclees and Elizabeth Lagoons are tidal water, with one new cut on the Docee River).
The branch carries app version 1.1.0, set by hand on purpose (W48 says never: `app_reads --check` refuses a new file under 1.0.0, and `--cut` is not used again), with its `app_reads.json` row: `water-parks` is a file 1.0.0 passes over. At the recut of release/1.1.0 this row replaces the one rc.1 recorded, and
the draft notes of 1.1.0 are the same text on both.
Last: T1923 ("Also called ...") at 7d025b472 (#1343). Then main (#1338, #1340, #1341), #1224 at b7bf93e29 (words only), and main with the depth charts in the app (#1330, #1333), then `fix/T1947-stop-after-your-steelhead` at fc7b490d7 (T1947; no clash; own second review), then main again (#1344 to #1347, #1349, and #1319: T1793, one place for the two answers), and main at 864306638 (#1348, #1350 to #1359: T1794 and T1795 whole), then `feat/T1923-lake-survey-links` at a567cbb385a (#1366: links to 11 lake survey PDFs; no clash; own second review), then T1959 at 254413c8f (#1368: three tide gauges, "Flows into" on the lower part; no clash; own second review), then T1974 at 687f06faf (the paper licence line; no clash; own second review), T1978 at fa22c5d07 (the same line on four creeks; no clash), then main (#1360 to #1372), then T1986 at 059e7ebc3 (#1387: eleven number lakes get their real names; no clash; own second review), the words "In the B.C. Synopsis" (T1923, #1398), and T2008 at d26195933 (#1399: waters closed to adults get red stripes on the Rules map; new file `age-closed`; no clash; own review), then main at c2dc064f0 (#1369 to #1412), T2021 (#1413: `rest`, tall levels to the millimetre; no clash; own second review), and T1910 at 029ea7663 (#1415: a chart's survey year from `charts.json`, Diana Lake in feet; two second reviews), then main at 637b3637c (#1414, #1416 to #1418), and #1427 (T1923: the other names on the Facts map, app only; GitHub green on the same content), then #1247 at 5cfe4ceed (T1645: the warning stays as long as its notice; feeds worker only), then T1647 at 3eb7e3ba5 (#1260: every reserve from the federal map, its file pinned on the Mac on December 25; its thread settled the clashes on that commit; second review of the join: nothing that stops the build), then main at e0011e8fe (#1136, #1406, #1419 to #1428; only `cloud-mac-checks.md` clashed: lines of both), then main at 534f2e8a4 (#1270, #1336 the daily stocking read, #1429 to #1436; the name chip keeps the other names and gives its height to the open key; the feeds worker accepts both notice formats and the stocking list). Nothing is still to come.

## How each clash was settled
| file | settled |
|---|---|
| `RULINGS.md` | rows of both sides. New ids used twice got a free number: #1207's E52 is E90, #1247's E47 is E91, #1255's T26 is T28 |
| `cuts.json` | both sides' cuts. Where both changed one cut, the owner's newer answer: #1224's Somass (Collins Farm), Skookumchuck, Whiteswan and Zymoetz words, #1141's Campbell River point |
| `name_variants.json`, `added_lakes.geojson`, `added_areas.geojson`, `area_closures.json` | every entry of both sides; added lakes 26 to 29 are four different lakes. Katherine Lake's old entry (`329098146`) goes, as #1264 says |
| `reach/cache.py` | policy notes 60 and 61, version 61 |
| `bundle/outside_note.py` | warnings first (#1224), then the notes that name another authority (#1181) |
| `answers/place/facts.py` | #1268's test (only a closure with no `when` closes an area); it covers #1181's hours. Both tests kept |
| `answers/gear.py` | a bait is left out for the water's own ban, and for a fish that is closed here (T1870) |
| `audit/check_curated.py` | each added area has exactly one areas def (#1224), wildlife areas checked too (#1181) |
| `KeepTab.tsx`, `salmon.ts`, `words.ts` | the red adults warning (T1750) and an area's own rules (T1722) both stand under the bar |
| `check-no-render-throw.mjs` | the same throw, now in `ownScope` (T1759 moved it) |
| `BOOK-QUESTIONS.md` | #1224's lines; the Frog Lake question is answered and gone |
| tests that count | 148 curated paths; corpus severities 133 / 358 / 1025, measured again |
| `places.test.ts` | gives `appPage` the DFO argument main's #1250 added |
| `trout_g2_keys.json.gz` | T1871's inches on every line, and #1256's one new sentence for Canuck Lake |
| five test files | their sizes say one digit more (T1871) |
| `climatology.py` | every level keeps millimetres (T1686), and the odd first year is cut (T1827, main) |
| `useMapColouring.ts` | closed lake parts (T1801), and main's one line for each missing feed (T1820) |
| four guard tests after T1857's stack | `basins.py` asks the drawn shape (a line), not the node's kind; the lake surveys file is listed as read by the facts stage, not by the atlas; the region id is written as a named key; the mini test expects each region once (T1688) |
| `trust.ts`, `forecastGroup` | main's rule (each day from every gauge with a number for it, T1863) over the gauges T1857 lets speak, as the map does |
| `caveats.ts`, `anglerOf` (#1318) | both kept: `sideCreekLabel(r)`, and after it `closedToVisitors(r) ? LIC.IN_FORCE : ""` |
| eight map files (#1329) | the stocked lakes (T200) and the closed lake parts (T1801) both go through to the map |
| three map files (#1330) | the scanned chart, the stocked lakes and the closed lake parts all go through to the map |
| `types.ts` | `nameSource` goes (T1889); the lake size words stay T1870's |
| `cuts.json`, Yakoun's signs | #1224's new place and evidence (T1806), with T1755's written-out name; every other cut as the side that changed it |
| `RULINGS.md`, second time | #1224 uses E75 to E89 and E96: so #1207's row is E90 and #1247's is E91 |
| `added_lakes.geojson` | 26 to 29 and 30 to 35: thirteen OpenStreetMap outlines in the licence words |
| facts stage key in `build.py` | both files: `lake_surveys` (T1648) and `fwa_corrections` (T1807) |
| Sakwi Creek | T28 (left out, reads open) over T1807's text that it closes; the ruling, the ticket and the Mac list say so now |
| `region-8.json`, Okanagan River | the December book's closure July 30-Sept 15 (T1179) now covers the two Oliver loops too: they have the river's rules (E79, T1806) |
| `barriers.py`, falls | an obstruction has its point (T1686) and the kind its own name says (T1939) |
| `allsources.ts` | main's `units` (T1945) and our `cited` (the notice's own link) both stay |
| `page.ts` licence tab | main's `units` (T1948) and our `anglerClosed` both stay |
| `reads.ts`, `useWaterFacts.ts` | a whole lake gives its item and name (T1910, main); the km outside B.C. (T1869) stay |
| `one-open.test.ts` (T1794) | its one-part water is now a lake: T1947's national park in the mini world cuts the last one-part river in two |
| `infoCard.ts` (T1957 on) | the lowest point is "at the B.C. border" where it is (T1931), and the heights are in the chosen units (main) |
| `caveats.test.ts`, `HelpPage.tsx`, `model.test.ts` | both sides |
| `boot.ts` (T1980, T2008) | no clash shown, but the start on a weak signal must also hold `age-closed`: added, with a test |
| `standing.ts` (T1857, T2022) | the gauges that speak are chosen first (T1857), and the check of an old forecast's change asks the same gauges |
| generated files | made again: mini release, style files, licence and source lists |

## What was run
- Second reader (W69), 2026-12-24: nothing lost, two notes corrected (Seven Mile Reservoir is added lake 28; the T1686 and T1848 checks have
  their own bullet). It did not read every file that merged by itself.
- On 3d076e66b, everything up to T1942: Python 12,358 passed, one pinned list mended after it (343ed2a77), and the four known failures below. App logic
  and render 12,874 passed. `check:fast` and types pass. A second reader read all later merges (458fdcdef to 3d076e66b): nothing lost.
- Python, no-data tier: 12,136 passed. Failures from the join were fixed. Four tests fail here and on main alike, because of the cloud
  machine: three in `test_makefile.py`, one in `test_depth_tiles_z8.py` (an older tippecanoe). Not counted as passed.
- App: logic and render tests 12,509 passed, one failure fixed; `check:fast` passes. After main was taken in: the website, core and data tests.
- Last, on db988b47c (everything): Python 12,505 passed, only the four known failures. App logic and render 12,948 passed on 24aaec7a2, then
  the tests that the later parts touch on db988b47c: 10,268 passed, none failed. Three second readers (5084a9596, 2274f6f1b, db988b47c): nothing lost; their notes are mended.
- On 4eb329a4d (main with T1793 taken in): the tests it touches, 3,706 Python and 9,920 app, all passed.
- On the join of main at 864306638: 1,693 Python and 10,598 app tests that it touches passed; one new test file mended after it, and it passes.
- With #1366 (a567cbb385a) and again with #1368 (254413c8f), GitHub ran everything on this same content: Python 1 to 4, app 1 to 6, both `slow` groups, bundles, gates: all green.
- With T1974 on it (88d204e22), here: the whole Python suite (only the four known failures) and 5,487 app tests of core, data and conformance.
- With T1978 and main at 071d8589a (3c9e9794f), here: Python 12,515 passed, only the four known failures; app 9,911 passed, and one website test that
  timed out on the busy machine passes alone. A second reader compared T1978 with the rows on the real rules: no water loses the line where a fish may be kept.
- With T1986 (26ee77cc0), here: Python 12,517 passed, only the four known failures; `check:fast` passes; it changes no app file. GitHub is green on its own commit.
- With #1398 and T2008, here: Python 12,527 passed, only the four known failures; 9,406 app tests they touch and the types pass. GitHub is green on each one's own commit, slow tests too.
- With everything up to c2dc064f0, T2021 and T1910, here: Python 12,532 passed, only the four known failures; the whole app suite 13,474 passed, then 11,036 after the
  next main. After main at 637b3637c: 1,106 Python and 9,455 app tests that it touches. Second readers: the join with main (one fault found: `boot.ts`), T1910 twice.
- Not run here: the `slow` project, the phone builds, every test that needs built data. The Mac runs them (steps 4 and 7 of its page).

## For the Mac
T2021: line 51 of `cloud-mac-checks.md` (Queens Bay, three levels).
T1910: Diana Lake's deepest line reads 30.5 m, not 100 m; its shallow share may show for the first time (about 20 % or 80 %). Heffley says "Chart dated 1950". The lake facts report's `year_drawn` is empty.
T2008: the release step writes `age-closed` itself (about 180 bytes; a stop if no angler closure names an age). After the release cut the web walk's pin again: line 46 of `cloud-mac-checks.md`.
The release tests T800 and T670 (G8): mended on main (#1395), and that is in. Its author ran both on staging's release: 18 passed.
**Depth charts:** the wrong places and years are mended (#1414, #1418) and are on this branch: the chart files may be made (2,662 charts, line 29 of `cloud-mac-checks.md`).
T1986: look at the eleven names in its ticket; search "2518" and "stoney lake".
T1974 and T1978, after the build: `/mnt/project-files/bug-fixes/T1974-mac-check.md` (Licence tab of Buckley Creek, the Dean, the Thompson, Little River, the Stamp and the Vedder).
T1959: a stop with "water runs down" is a finding: tell the cloud the creek it names. Then line 36 of `cloud-mac-checks.md`. `gauge-page.release.test.ts` expects 11 tide gauges: red until the new build.
T1947, after the build: Stamp, Cowichan and Somass say "after keeping 2, stop fishing this river today" (Quatse River and Haida Gwaii with the Yakoun: 1) on a day hatchery
steelhead may be kept, source "Federal law"; never in a national park, on a lake or on a closed day.
T1923: the bundle prints the table `other_name` (272 rows, 264 waters) and any name it leaves out; more than ten waters missing stops it. Look at the size of the `core` file (limit 1,650,000 bytes; it was 1,621,868 and grows by about 7 kB): read that size first.
T1939: fetch the fish records again BEFORE the build (`PYTHONPATH=. .venv/bin/python data/fetch_data.py --layers fish_observations`, then the count, his yes, the pin: `data-build-order.md`); after it, line 32 of `cloud-mac-checks.md`. The facts stage runs again (sidecar format 4) and measures `water-parks` (limit 10,000 bytes); a camping park with no name in the BC Parks file stops the build. One run timing feed serves T1859 and T1939.
#1224: `tickets/T1800-files/mac-checks.md`. All of its new rounds need the new atlas.
**Before the build make the past water levels again** (`clim.json`: the start of `data-build-order.md`), or the side build stops at its very end.
**The classified pins (T1941):** the build itself does not stop on them. After it run `python -m pipeline.regs.classified_waters --check --bundle
data/generated/side/next/deliver/bundle.sqlite`: it names the walks above Deena Creek and the Thompson. Then `--write-pins` with the same path, read the diff,
commit: `/mnt/project-files/bug-fixes/T1940-mac-check.md`.
T1930 needs the depth tiles before the lake facts. The side build does that by itself; a `deliver` step run alone needs `--tiles`. Its ticket has three numbers where the Mac must stop.
Lake names (T200): new shown names for Colliery Dam Upper and Lower, Rohr, Pushki, Carol, Lake Ida Ann, Wilderness, Allen Meadows, Logger's, Powerline,
Engstrom's Pond, Tory, Lintz, Lower and Upper Aosta, Float and North Kernaghan; search finds "Ripple Lake" and "Flat Lake"; old names still work.
Also Two Mile, Cameron, Allan and Grizzly Lake (329272369). Pond 329482842 loses "Sardine": no search result, `/sardine` leads to its region page.
T1880 to T1888: `/mnt/project-files/bug-fixes/T1881-mac-check.md`. T1793: `app/tools/both-answers.test.ts` with `RELEASE_DIR` on the new release.
T1857, T1869, T1648, T1688, T1913: item 30 of `tickets/T1600-files/cloud-mac-checks.md`, with its two "stop" numbers. T1858: its ticket.
T1913: `wbk` 329676604 is "Shaw Lake", 329676763 "Kingswood Pond" (both 1-1), 329533184 "Marie Lake" (2-6): found by search, with their region's
general rules. 329676629 stays "Sherwood Pond", 329101341 stays "Shaw Lake"; the other three Marie lakes keep names and rules.
After the build: `scripts/trout-refresh.sh --release <the side release>` (T1871).
Read the binding diff against the expected changes of ALL joined pull requests together: each list was written for its branch alone.
