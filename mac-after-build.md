# mac-after-build: fixes that merge without the data build and show after it (cloud, updated 2026-12-24 23:25Z; goes with mac-data-build.md)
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
