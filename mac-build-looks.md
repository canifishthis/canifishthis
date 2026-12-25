# mac-build-looks: what to look at on the finished data build, for the later groups of fixes (cloud, updated 2026-12-25 04:15Z; goes with mac-data-build.md)
A thing under "Must change" that did not change, or one under "Must not change" that did: push nothing, tell the cloud.

## T1874, five stored answers: IN the data build (branch fix/T1874-stored-answers, inside the joined branch). No extra command.
Set the app's date to the day given. T1871 is in the build too, so inches have one digit more.
Must change:
- Kitimat River, any day in December: the hatchery rainbow trout row says "50 cm (19.7 in) or less". "Steelhead" under Release says "a rainbow over 50 cm (19.7 in)".
- Kitimat River, July 15, "Fished elsewhere today?": "Kept 1 at a lake? Keep 1 more here, or 4 if they’re hatchery rainbow trout."
- Lardeau River, any day: "Keep 2 more here, or 4 if they’re rainbow trout." Vedder River, October 10: "Keep 2 more here, or 3 if they’re hatchery rainbow trout."
- Peace River, Highway 29 to Site C, December 24: "Kept 1 at a lake? Keep 2 more here." It said 3.
- Little River and Nicola River, January 1: kokanee and white sturgeon stand in their own closed line, with no "You can keep them from". No crayfish traps under Methods.
- Nicola Lake, any day, Methods, Spear or bow: "Not for burbot here." It said "Burbot allowed."
- Whitetail Lake, the sheet of bull trout: "Counts toward the 5, together with brown, lake, cutthroat and rainbow trout. Only brook trout may go past 5, up to 20 in all."
Must not change:
- Any limit, size or closed day. Only sentences and the split of a closed line change.
- Adams Lake and other waters where burbot may be kept: still "Burbot allowed."
- Brook trout's own sheet on Whitetail Lake: still "Counts toward the 20 in all".
Counts in the comparison (trout and char, from release r-82fc4a03690c): Kitimat system 20 answers, "a rainbow over 50 cm" on 13 more, lake line about 36, two limits 60, burbot 10 named waters.

## T1876, IN the data build (inside the joined branch)
Creeks that flow into a classified river count like the river (B.C. Reg. 125/90, Schedule A; Dawson, December 24).
Full detail: `tickets/T1876-creeks-count-like-their-river.md`.
In the build's own output:
- `designation_carried` is empty. `designation_by_law` is filled: 18 creeks, and probably the Nithi River as number 19 (through François Lake, T1752). That one is expected, not an error.
- The binding diff changes licensing only. No rule moves.
- Write the pins again: `python -m pipeline.regs.classified_waters --write-pins BUNDLE`. Read them, then commit. `to_cut` becomes empty.
Must change:
- The 18 creeks (list in the ticket): the Licence tab names the river's unit on every part, with no "may need" words.
- Nicola, Spius, Coldwater, Deadman and Bonaparte, October 1 to December 31: the Classified Waters Licence and the steelhead stamp are asked. Outside those dates: not.
- Every stream that flows into the lower Thompson has the same: Guichon Creek and Hat Creek too.
- Glacier Creek: the Morice River's unit, not the Bulkley's.
- McKinley Creek: only below its lake.
Must not change:
- Moffat Creek and Little Horsefly River: no unit and no note.
- Any limit, size, gear rule or closed day.
- Crag Creek: it is closed all year, so its licence line is not important (written in the ticket under "Left").

## T1881 with T1880, T1883, T1884, T1885, T1887, T1888: joined (branch fix/T1881-words-for-the-data-build)
Each ticket has the full detail. The cloud saw all of it only on stored tables and the mini release.
Must change:
- **Closed "Trout and char" row (T1880).** A number only where one limit holds: "5 a day". Hatchery fish only: "2 a day, hatchery only". "open to see": Vedder River, and also Kamloops Lake, Shuswap Lake, Cowichan Lake, Adams River, Bella Coola River (a smaller rainbow or cutthroat limit inside the number, about 70 waters). Over all waters on December 24: number about 72 %, open 7 %, release or closed 21 %.
- **Mara and Shuswap Lakes (T1884).** "Fished elsewhere today?" heads the shared count with its own fish, not "Trout and char". The same on Ross Lake and the St. Mary River's tributaries.
- **Kinbasket Lake (T1887).** One possession rule per fish: lake trout and bull trout, 1 daily quota (Zone 7A's), not 2 as well. Also on the rivers that lie on Region 5, 6 or 7B's line with 7A (Cottonwood, Nechako, Big Bend, Liard): "you may have 10" goes away there.
- **Charlie Lake, May 20 (T1887).** No possession line for Arctic grayling while every grayling goes back. On December 24 the line stands.
- **Liard River (T1881).** "every water in the Liard River watershed (map p.63)"; p.63 is a link to the book.
- **Eve River (T1883).** The upper part starts at the bridge, as its own stretch does. No other part's name changes because of T1883.
- **Visitors (T1885).** Skeena, Zymoetz, Kitsumkalum: the closure for non-guided visitors in plain words with its days and dates, and "(applies today)" on a day it holds.
- **Kootenay River, "B.C. border → Lake Koocanusa" (T1888), 47 m.** Burbot: release. Bull trout as on the lake. This is the one that needs the atlas: look that the stretch is bound to the Koocanusa row.
Must not change:
- Lake Koocanusa itself: every rule and limit as before.
- Waters in one region only: the possession lines.
- Any closure for other anglers (youth and disabled waters): the same words.

## T1857, T1869, T1648, T1688, T1913 (gauges, river km, lake depths, region tiles) and T1858: joined
- Read item 30 (it was 28) of tickets/T1600-files/cloud-mac-checks.md on the joined branch. Two numbers are a STOP: `km_outside_bc` is about 200 streams (ten or none: stop); about 713 fewer coloured river pieces (twice that: stop).
- T1913: 329676604 is "Shaw Lake", 329676763 is "Kingswood Pond", 329533184 is "Marie Lake".
- T1858: "What the Mac must look at" in tickets/T1858-small-true-facts-from-the-next-data-build.md. A river with its mouth in B.C. on the border list, or a named area with no name: tell the cloud. Never take the check out.
- T1793 (#1319, once merged; comes by main): in app/, `RELEASE_DIR=<the new release> pnpm exec vitest run tools/both-answers.test.ts`. It must pass: every screen gives a water the same two answers.
- T1930 (shallow part of lakes), three STOPS: `shoal.said` in the placed set's report.json is about 430 (under 350 or over 500: stop); `shoal_over_10_from_the_survey` over 80 lakes: stop. Facts: Quatse Lake about 49 %, Humamilt Lake about 31 %. A `deliver` step run alone needs `--tiles`.
- Lake names (T200): the list is under "For the Mac" in tickets/T1606-files/data-join.md on the joined branch. Search finds "Ripple Lake" and "Flat Lake", old names still work, pond 329482842 is no longer "Sardine".
