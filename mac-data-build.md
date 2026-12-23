# mac-data-build: the ONE data build, for the bigger 1.1.0 (cloud, updated 2026-12-23 01:55Z; section C of mac-ready.md)
Dawson picked "Yes, fixes you already ruled on" (2026-12-22). Not in it: stocked lakes (T200) and findings he has not answered.
Build once, after the cutoff (plan-1-1-0.md; proposed Sun Dec 27). Late ones wait for the next release: T1656, T1665, #1181, T1688's tile rebuild, and anything under 2 without a PR at the cutoff. "Lines" = tickets/T1600-files/cloud-mac-checks.md on the PR's branch.

## Today
In the live reach run (data/generated/reaches/full) read why the rule atnarko_bella_coola_rivers.r2 (cut
south_atnarko_river__tenas_lake) closes nothing there. Write the reason into T1660: its code waits on it.

## 1. PRs that wait for this build (do not arm them before it)
- #1135 December book, #1141 three late rulings (both T1179).
- T1645 step 2, salmon closed on the Yukon drainage and Silver Salmon River: its PR comes once #1132 is merged.
- #1207 (T1659, a draft; atlas) ponds that close with their river. river_call_report.json says 43 ponds, 0 held, 0 outside; the binding diff
  lists those 43 and no other. If the build stops and names a pond, tell the cloud. The pool below Terzaghi Dam (50.7875, -122.2191)
  says closed all year; Carpenter Lake above it is unchanged.
- T1686 seventeen bugs in the atlas, tiles, gauges and trout data (branch fix/T1686-next-data-build, no PR yet). Read the binding diff and
  look at the lakes whose way out changed; Adams and Waneta were the hard ones. The build must show: a line "exits: N left out" with the
  Theodosia, the Kloiya and Lava Fork (a person reads any other name on it); about 4,376 cascades on the obstacles map (3,911 before)
  and a printed list of names left out; Honeymoon Lake with no "See down to"; Sherwood Pond with a Size. Lakes counted under
  "secchi > the lake's max" go into T1648: in some the depth is the wrong figure.
- T1688 the regions are in the tiles twice (branch fix/T1688-regions-once): one tile build. Only after Dawson's yes on the findings page.
- T1675 stored answers (no PR yet): compare the answers with the live release; only the waters named in its ticket change.
- T1676 rule reader (no PR yet, atlas): compare licensing_section and licensing_carried; only Limonite Creek (to B) and the Sitkatapa change.
- Optional, never hold the build for it: #1181 (T1720) drinking water areas closed by bylaw. No new atlas.
  Ready for its build since 2026-12-23 (branch at 42b008b5a; check that `ci ok` is green).

## 2. Planned in #1155 and #1159, no code yet (Dawson may take any out)
- New atlas: T1656 the Creston area's bass and perch rule stops at its edge.
- Maybe atlas: T1660 South Atnarko closes from Tenas Lake down; T1664 Seeley Creek stops at the lake.
- No atlas: T1653 no set lines on six lakes; T1657 set lines allowed on Nilkitkwa Lake; T1661 closed-end warnings on Weaver and
  Kootenay Lakes; T1662 the Morgan and Little Mitten rules move to the right lakes (after #1135, same file); T1663 one lake
  trout over 50 cm in Gwillim and Muncho.
- T1665 closures of upper creeks go on above the lake: a reach run and a count FIRST. If Dawson has not settled that list, build without it.

## 3. Fixes that merge without the build, and show after it (look at each on the new build)
#1175, #1177 and #1178 wait for Dawson's answers before they merge.
- #1175 Edmond and Wilkie Creeks: no "Open" sentence. Grady Creek: no "all year". Iron River: still "Open Jul 15–Aug 31".
- #1176 Stellako River between the two signs, Gear in summer: all four baits under "Not allowed".
- #1177 (atlas and a new bundle: cut_place has a new column) the release step passes; it may stop on a searched place far from every
  part, and names it; searching "Cedarvale" opens the stretch at Cedarvale.
- #1178 Littlejohn Creek, Licence, under 16, other province: permit, "Nothing else …", then the basic licence with its price.
  Compare the exemption lines before and after.
- #1179 (atlas) Kitsumkalum River, Facts: about 110 km, its fish, drainage area, August temperature. Read in report.json the rivers whose main line changed, "main stem shorter than
  the item's longest section".
- #1182 the first promote may refuse a cut it used to call made: read each one before any `--accept-unplaced`. "NOT COMPARED" for three lists, once, is expected.
  With it (T1717) brook trout on gnis:24390, Lower Arrow Lake's tributaries, lose "1 over 50 cm", as the book says. The wider card check
  stopping on any other water is a real finding: keep the message.
- #1187 Adsett Creek, July 15: the bull trout row says its possession limit of 1.
- No fix written: search does not find "Hagan Arm" on Babine Lake (bug r4-again-8).

## Steps
1. One local branch, never pushed: origin/main plus all of 1 and 2. (#1135 and #1141 merged together clean on 12-22.)
2. `scripts/fast-fail.sh`, then `scripts/heavy.sh next-build 50 -- .venv/bin/python -m pipeline build --side data/generated/side/next --atlas`
3. `.venv/bin/python -m pipeline.atlas.reach.binding_diff data/generated/reaches/full <the run in data/generated/side/next/reaches/>`.
   Only the waters in the PRs' Lines may move. T1656: only waters that touch the Creston area. #1141: the log says "marshes read as
   lakes (P9): N", 45 plus the Okanagan oxbows. T1645: both new cuts on the Silver Salmon River are placed. Anything else moves:
   arm nothing, ask Dawson.
4. On that build: `--with-data` and `-m slow` tests; the answers diff (Robb Lake releases bull trout Aug 15 to Oct 15); one marsh's
   card and map. #1135: `extract_synopsis --check-against pipeline/regs/extraction/baseline/2025-27.json`. #1181:
   `.venv/bin/python -m pipeline.regs.local_closures --outside <bundle.sqlite>`, and the salmon size gate passes.
5. Clean: arm them. T1656 only after Dawson has seen before and after pictures of Goat River and Corn Creek. Once merged: build the new atlas on main and promote it (plan part 3), before main goes into release/1.1.0.
