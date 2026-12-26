# mac-after-build: fixes that merge without the data build and show after it (cloud, updated 2026-12-26 05:05Z; goes with mac-data-build.md)
Look at each on the new build. #1175, #1177 and #1178 wait for Dawson's answers before they merge.

- #1175 Edmond and Wilkie Creeks: no "Open" sentence. Grady Creek: no "all year". Iron River: still "Open Jul 15–Aug 31".
- #1176 Stellako River between the two signs, Gear in summer: all four baits under "Not allowed".
- #1177 (atlas and a new bundle: cut_place has a new column) the release step passes; it may stop on a searched place far from every part, and names it; searching "Cedarvale" opens the stretch at Cedarvale.
- #1178 Littlejohn Creek, Licence, under 16, other province: permit, "Nothing else …", then the basic licence with its price. Compare the exemption lines before and after.
- #1179 (atlas) Kitsumkalum River, Facts: about 110 km, its fish, drainage area, August temperature. Read in report.json the rivers whose main line changed, "main stem shorter than the item's longest section".
- #1182 the first promote may refuse a cut it used to call made: read each one before any `--accept-unplaced`. "NOT COMPARED" for three lists, once, is expected. With it (T1717) brook trout on gnis:24390, Lower Arrow Lake's tributaries, lose "1 over 50 cm", as the book says. The wider card check
  stopping on any other water is a real finding: keep the message.
- #1299 (T1839; must be in main BEFORE the build) towns list the small lakes near them and no tidal water: Vancouver lists Trout Lake, Steveston lists no Fraser River, Port Alberni still
  lists the Somass River. New stop: the build ends and names the water if a named water has no line and no outline. None is expected: if it stops there, tell the cloud.
- #1187 Adsett Creek, July 15: the bull trout row says its possession limit of 1.
- #1271 (T1846), Facts: Quesnel Lake (6.7 m, clear), Keith River coho, Fleming Lake (no "1901"), the Goldstream River near Revelstoke (no salmon). Needs the run timing step on the steps page.

The looks for T1874, T1876, T1881 and later fixes are on their own page: `git show origin/notes:mac-build-looks.md`.

## T1940, T1941, T1942: IN the data build (inside the joined branch). Its pins are written after the build, in step 5 there.
Must show:
- **Deena Creek**: creeks that flow in with no line of their own say "Class II water" at the top, all year.
- **Endako River, Gosnell Creek, Deadman River, Nicola River** and the other creeks whose own line has no class: the class line at the TOP of the page (Dawson: "Why does this creek not have a cw license badge at top?? That is bad... ").
- On the Licence tab of those creeks, a closed line **"Where the class comes from"**. A tap opens the words and two links (the book's page, B.C.'s law). It is there only when the class applies on the day.
- **Bighorn (Ram) Creek**: Class II, and NO such closed line (its own row says "see Wigwam River").
- **McKinley Creek**: "The book does not say it for this creek. B.C.’s law does."
- The Sources screen has a new row, "B.C. fishing law, Schedule A".
Must not move:
- Horsefly's Moffat Creek and Little Horsefly River: no class.
- Every classified river itself: same words, no closed line.

## T1959 (#1368), IN the data build: line 36 of the Lines (three tide gauges; "Flows into" opens the lower part of the river).

## T1939 (#1339), IN the data build: look after the build AND a new run timing feed (`feeds-runtiming`)
- Facts: the lowest part of the Fraser and of the Skeena lists steelhead and salmon; "Fish seen here" has far fewer "1995"; Robson River shows Emperor Falls and Falls of the Pool as waterfalls, each once; Buntzen Lake has no camping line.

## T1947 (branch fix/T1947-stop-after-your-steelhead), IN the data build: Region 1 rivers say to stop after the day's steelhead. Nothing to do before the build.
Must show:
- **Stamp, Cowichan, Somass and Yakoun rivers**, a day hatchery steelhead may be kept: "after keeping 2, stop fishing this river today". On Haida Gwaii and on **Quatse River** the number is 1. The steelhead's sheet says "Once you have kept N steelhead here, stop fishing this river for the rest of the day", source **"Federal law"**, and the link opens section 56(2).
- "All sources" has the group "Federal law".
Must not show:
- No such line on a stream inside Pacific Rim or Gwaii Haanas, on any lake, or on a closed day.
- No block "Rules in Region 1".
- Vedder River: its line still cites the book.

## T1974, IN the data build: the paper licence line names hatchery steelhead only where one may be kept
- Licence tab, **Dean River** and **Thompson River** below Kamloops Lake: "Keep an adult chinook? Carry your paper licence", with no steelhead in it.
- **Little River** (between Little Shuswap and Shuswap Lakes): no Shuswap rainbow in that line.
- **Stamp River** and **Vedder River**: the line still names hatchery steelhead.
- **Shuswap Lake** and **Kootenay Lake**: the line still names their rainbow.
- How many: On the old staging release about 2,579 of 6,999 parts lose "hatchery steelhead". No part may lose it where a hatchery steelhead may be kept on any day.
- T1978: **Marshall**, **Shamrock**, **Kilgard** and **Buckley Creek**: that line names no steelhead.

## T1986, IN the data build: eleven lakes called by a stocking number show their real names (the table in tickets/T1986-real-names-of-number-lakes.md on the joined branch)
- Look at the eleven names, such as "Stoney Lake" (was "Lake 2518"). Search "2518" and "stoney lake": both find it first. Read any new line in `shown_name_report.json`.

## T2008 (#1399), IN the data build: the Rules map marks waters closed to most anglers 16 and over with red stripes and a red border (Dawson's pick). Line 46 of the Lines.
- T1923 (#1398): "Also called" says "In the B.C. Synopsis".

## T2021 (#1413) and T1910 (#1415), IN the data build
- T2021, line 51 of the Lines: Kootenay Lake at Queens Bay, alert form, Level: Middle, High and Very high give three different levels.
- T1910: Diana Lake's deepest line says 30.5 m, not 100 m. Heffley Lake says "Chart dated 1950". In the lake facts report `year_drawn` is empty.
