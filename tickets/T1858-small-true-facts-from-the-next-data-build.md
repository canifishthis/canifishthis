# T1858 — Lakes in parts show their gauges, "B.C. border" where a river leaves, no 0 °C August, six park names

Status: IN PROGRESS — built in the cloud on made-up data; the Mac's data and tile builds show whether the real data agrees

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1858 | Four small true facts from the next data build | IN PROGRESS | — | the data build and the tile build on the Mac |

Release: this release
Affects: data

Source: the bug hunt (r30-trips-2, r25-river-2, r27-cond-5, r22-marks-2), confirmed by the owner on the findings page.

## What was wrong, and what changes
1. **Kootenay, Babine and Williston lakes said "no gauge"** while five gauges there work. The gauges stood on the whole lake, and a lake cut into parts owns
   no section. Now such a gauge stands on the part it is in (`consume/lake_parts.py`), and a part without a gauge reads those of its lake's other parts.
   Not Kootenay's Lower West Arm: the level below Grohman Narrows is not the lake's (`data/curated/gauges/own_level_parts.json`, a new hand file).
   The build now stops when a lake's gauge is on no water.
2. **"Mouth" where a river only leaves B.C.** The Kettle, the Liard and more end at the border here, not at their mouth. Now such an end reads "B.C. border":
   a main line that begins above 0 m, with no water below it (its own side channels do not count), within 300 m of the B.C. outline (`spans.write_border_ends`).
   In the 1.1.0 build 32 more ends than the first rule (100 m, any water below) found: the Stikine, Alsek, Unuk, Liard, Kettle and Petitot among them.
3. **"Water in August: 0 °C"** on five creeks. Now 0 or less in the source is no number (`water_facts/streams.read_thermal`). 0.6 °C and up stays.
4. **Six parks had no name on the map** (Strathcona, Valhalla, Gladstone, Say Nuth Khaw Yum, Sustut, Wakes Cove). Their outlines touch themselves, and the
   name's place was looked for one level too high in the mended shape. Now it is found, and the export stops when a named area has no place for its name.

## What the Mac must look at
- The build prints "N station(s) of a lake cut into parts stand on their part". The match file has 27 there; those that are closed for good take no water.
  Gauges with a water: 08NH064 and 08NH067 on Kootenay's Main Body, 08EC003 on Babine's, 07EF002 on Williston Zone A, 07EF003 on Zone B.
- It prints the rivers that now end at the border. Expect the Kettle, Liard, Petitot, Alsek, Bridge River (far northwest), Boundary Creek and Sleigh
  Creek. A river that has its mouth in B.C. in that list: tell the cloud.
- Any part name or reviewed text that said "Mouth" for those seven: a new name can stop the answers step.
- The tile export stops with a list if another named area gets no name. Send the list to the cloud; do not take the check out.
- Map at zoom 9: "Strathcona Park" over Buttle Lake.

## Owner
- [x] 2026-12-24 — Is it a bug that these lakes say they have no gauge? (r30-trips-2) yes
- [x] 2026-12-24 — Is it a bug that the Kettle's border end is called its mouth? (r25-river-2) yes
- [x] 2026-12-24 — Is "Water in August: 0 °C" a bug? (r27-cond-5) yes
- [x] 2026-12-24 — Is it a bug that six parks have no name? (r22-marks-2) yes
