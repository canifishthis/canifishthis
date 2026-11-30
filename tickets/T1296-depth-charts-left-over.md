# T1296 — Depth: every chart not in 0.10.0 ships, and the Info map shows them
Status: OPEN — planned 2026-11-30 (## Plan): one orchestrator (Opus) runs lanes R, D, M; owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1296 | Depth: every chart not in 0.10.0 ships, and the Info map shows them | OPEN — planned 2026-11-30 | — | all of it: lane R (the artifact, his marks), D (data), M (the Info map), then the freeze and a side tiles build |

## Owner
- [x] 2026-11-28 — Mark each new placing on the review page, or rule the chart out in words. Owner 2026-11-28: "lets add all the missing ones to a ticket we defintely can do them including rose lake the unsure one that should be near a railway. this to a ticket inlcuding the ones not done +drewdy." → on page version 41 (entries 195-222): "i finsihed labelling chrts in artifact we have duplicates ther enow so take last ones" (2026-11-30). Read: where one chart has two marks (his earlier placing and its side-by-side entry, or a re-mark), the latest mark wins. The page stays up until he says to delete it. Export: `T1188/marks-export/placed-2026-11-30-0221.json` (27 accepted, 0 problems; the later mark won every pair).
- [x] 2026-11-30 — 206 Natalkuz 00296001 (the 1951 survey from before the Nechako Reservoir; he marked it Unsure) → "Rule it out" (2026-11-30). Delete the review page now? → "keep artifact in claude for a few weeks to make sure we have no other use for it for a while" (2026-11-30): the page and its Esri stills stay, unused, until he says.
- [x] 2026-11-30 — Drewry 00289001's unit, from pictures of both sheets (each prints MAX. DEPTH 80 FT, MEAN DEPTH 42.4 FT, a scale bar in feet; the vector lines run 20 to 120, soundings to 162) → "Feet, ship it" (2026-11-30). Read units the same day without a question: Rose 00119801 and McIvor 00185501 print DEPTHS IN METRES. Lower Arrow 00295001 has no depth line in its vectors (shore only), so it draws nothing and is held by name (`no_depth_lines`).
- [x] 2026-11-30 — J's seven names, from the binding diff on a side atlas (rule 63): 11 unnamed headwater streams touching those lakes, pruned while the lake had no name, come back and answer their zone's rules (before: no water drawn, no answer; nothing answered before changes, no rule loses a section). Rows: 356068905:68 Long 385 m z3; 356122974:80 Long 587 m z5; 356326626:189 Sawmill 535 m z7a; 356354298:6369 Summit 933 m z5; 356354917:4309 Sawmill 1,549 m z7a; 356363854:4182 Long 445 m z3 (MU 3-39; the rest of its stream is Region 5 and keeps z5); 359257599:79 Island 626 m z7b + Liard watershed; 359316697:989 Robinson 2,144 m z7a + Williston zone A; 359379446:792 Beaver 156 m z7b + Liard; 359456255:104 Island 1,031 m z7b + Liard; 359494909:0 above Robinson 801 m z7a + Williston → "Ship all 11" (2026-11-30). PR #462.
- [x] 2026-11-30 — Five A charts with no closed shore in their own files (Black 00021201, Nitinat 00042001, Stave 00097901, Johnston 00277301, Bear 00285701): lines only, or close the shore and draw bands? → "Try to close shore and deaw bands" (2026-11-30). Not built yet.
- [ ] 2026-11-30 — The bands after lane D's gap closing (before/after pictures of 00224501, Trout, Slocan, Albert Head, Drewry, Gwillim, Beaver; the #463 review's back-turning chords) → "We need to make it actually good. And right now some of the examples you sent look bad. Maybe it is time for a new chat to pick up from here for you? First starting with improving this?" (2026-11-30). Read: #463 does not merge as built; a new chat starts by making the bands right (which examples look bad and why, then a fix shown to him), restart notes in the planning notes `T1296/RESTART-depth-charts.md` (a repo restart page waits for room in the docs budget). Then the same pictures again on one numbered sheet (1 00224501, 2 Trout, 3 Albert Head, 4 Beaver, 5 Drewry, 6 Gwillim T218): which look bad, and what is wrong? → "1 looks bad, 3 looks bad, i cant tell on 2" / "6 looks bad, 5 is hard to tell." / what is wrong: "Blobs / notches, Bands vs lines, Odd shapes" (not "Spills past the shore") (2026-11-30). Read: 1, 3, 6 bad; 4 (Beaver) not marked bad, though notches were known there; 2 and 5 too small to judge: close-ups owed. Close-ups (each lake in pieces): Trout after → "After looks right"; Drewry → "Looks right"; Beaver → "Looks right". What is wrong on each bad one (close-ups) → 1: "Bands vs lines, bands with lines that are not filled?"; 3 Albert Head: "Odd shapes"; 6 Gwillim: "No colour bands" (2026-11-30). Read: 1 = depth lines drawn where the colour does not change (open lines no band closes); 3 = the straight-edged patch and square corners; 6 = T218 lakes get filled bands, not lines only. Also, on how to ask: "if you have questions ask them as questions please" (2026-11-30).
- [x] 2026-11-30 — The seven lakes with no Atlas name (J): name each from its chart? → "A - assuming they matched then yes to all." (2026-11-30). Matched: five fit on their own at 0.92 to 0.96 overlap; Long and Island he marked Right.
- [x] 2026-11-30 — The plan's four questions (what "all charts" covers, the Info map, the charts held by a rule, the artifact's tools) → "q1) B .. C is something we want to do in the future but not for a little bit. q2) A q3) A but we should look at the 2 charts for murphy and carp. q4) we are almost done the charts so lets use the artifact and finish the labelling then it can be killed." (2026-11-30)
- [x] 2026-11-30 — Moffat's and Parrott's unit, Murphy and Carp (both surveys), Albert Head Lagoon's 999 arcs, from pictures of the printed charts → "Feet, ship both" / "Keep the newer" / "Recode them, ship" (2026-11-30). Read: Moffat and Parrott sheet 2 of 2 print MAX. DEPTH 48 FT and 117 FT (the freeze had read sheet 1 only); Albert Head's 999 arcs lie on the printed 0.5 m and 1.5 m lines.
- [x] 2026-11-30 — The Info map, from pictures of the real app (lane M): the two key colours (T1307), a chart larger than its lake (T1294), the colour fix in `app/packages/map/src/paint.ts` (outside lane M's files), a small lake's chart below zoom 11 (T1301 B) → "A: grey for no chart" / "A only" / "Yes, edit paint.ts" / "lower tile start zoom but also we want charts to be simplified properly." (2026-11-30). Read: lakes with no chart take the grey `color.water.ungauged`, charted unchanged; the larger chart stays as drawn with a key line saying it reaches past the Atlas shore; the colour holds to zoom 11 by a step in place of the interpolate; the depth tiles start below 11, simplified per zoom (lane D's side tiles build), the style's depth layers follow.
- [x] 2026-11-30 — The step breaks the satellite look's curve merge (`app/packages/map/src/on-imagery.ts` throws on a step): may lane M edit it so a step merges as before? → "Yes, edit on-imagery.ts" (2026-11-30). Read: over satellite the colour still fades from zoom 10 to 11 as today; the plain Info map holds it to 11.

## What is left (review page number, chart id, name)
Full text, reasons and tools: `night-notes-2026-11-27-planning/T1188/TICKET-DRAFT-depth-charts-left-over.md` (the planning notes, outside the repo).
- A. Never placed (12). No closed shoreline: 195 00021201 Black Lake, 196 00042001 Nitinat Lake, 198 00097901 Stave Lake, 203 00277301 Johnston Lake, 204 00285701 Bear Lake, 206 00296001 Natalkuz L. No lake found for the code: 197 00096901 Bear Creek Reservoir, 199 00158901 South Gataga Lake No. 2, 200 00185501 McIvor Lake, 201 00216001 Squirrel Lake, 202 00220501 Tatlatui L., 205 00295001 Lower Arrow L.
- B. Marked Unsure: 28 00119801 Rose Lake; owner: it "should be near a railway". Place it on the Rose Lake beside a railway line.
- C. Shape will not come right with a polynomial bend: 140 00289001 Drewry Lake (83 %; owner: "the chart is just ditorted ... it is very close just the middle is off"): needs a rubber sheet that cannot fold, a NEW warp kind the freeze (T1295) refuses today, so agree the export field first. 141 00304201 Barney Lake (68 %): the Atlas outline stops at the BC border.
- D. Hand-adjusted charts where a refit scored better but moved far: 34 McKay, 35 Myles, 36 Neilson, 56 Fifteen Mile, 29 Osoyoos, 46 Rose Valley, 30 Prior: show him each pair. Never touch 45 Og Lake.
- E. Depth-line charts (70 to 79): no shore bend may touch them; 74 00176701 Kitsumkalum and 79 00295501 Mackill were bent before this was known: his word whether to put them back.
- F. The PDF sheet matching. Owner 2026-11-28: "make sure all info on the pdf matching is recorded too." It is in T1188/sheet-match-breakdown/ (BREAKDOWN.md, sheets.csv, build_breakdown.py); the pile counts are stale against his 193 marks: rerun and record them. His rule: "yes my marks mean it is right and proven".
- G. Accepted but held out of 0.10.0 by the freeze: 00041901 Moffat Lks and 00194901 Parrott Lakes (the vector file's deepest line is deeper than sheet 1's printed maximum; sheet 2 prints 48 FT and 117 FT: feet, they ship, owner 2026-11-30); 00284701 Long Lake and 00153801 Island Lake (the marked lake has no item in the registry). Kamloops L. and Isaac Lake ship: the owner ruled feet. 00305201 Boy Lake is held on the owner's word (2026-11-29: "we could just remove boy lake for now and add it to the artifact fix"): its bands were refused, 19 % of its lines lie outside the chart's own shore.
- H. Band artefacts, same ticket on his word ("those can be combined too"): the straight-edged 150-200 m wedge on Trout Lake 00150501 (a long gap in the 200 m line; "fix it by using the data better"), and any other odd band shape found. Thin gaps (under 15 m) between a chart's shore and the lake outline are filled with the shore band (owner 2026-11-29: "Fill thin gaps (Recommended)"); 38 small lakes have over 5 % of their band area filled this way (`report.json` `thin_over_pct`): look at a few. Depth-line vertices are 3,910,932 of a 4,000,000 gate: the next added chart needs the lines thinned or the gate re-argued.
- I. Two small second pieces taken off their charts for 0.10.0 (no depth line falls in them): wbk:329657974 on 00130601 Wright Lake, wbk:329657984 on 00179701 North Cameron Lake. Owner 2026-11-29: "Drop both and add to ticket for the chart changes in next release".
- J. (from T1267) Charted lakes the Atlas leaves unnamed, so no registry item: 00020301 Beaver (wbk 329311240), 00163001 Robinson (328984331), 00205501 Sawmill (329343382), 00235601 Summit (328964608), 00305501 Campbell (329524137), with G's Long (329060834) and Island (329156062). No same-named lake within 30 km of any.
- K. Held by a rule: 00019301 Albert Head Lagoon (14 arcs at 999 beside its 1 m line: they are the printed 0.5 m and 1.5 m lines, recoded by position and shipped, owner 2026-11-30); 00191501 Murphy 1971 and 00287101 Carp 1971 stay out (`SURVEYS_PER_LAKE = "newest"` keeps 00191301 and 00287001; his look 2026-11-30: "Keep the newer").
Measured 2026-11-30: 27 of the 510 zips are not in 0.10.0's 483 rows (A, B, C's Drewry, G, J, K).

## Plan (2026-11-30)
Folded in: T1267's five unnamed lakes (J), T1295's held charts (G), T218 (the 28-lake digitised layer, where it adds a lake
the vector charts lack), T1294, T1307, T1301 A + B. Closed the same day, shipped in 0.10.0: T1267, T1268, T1269, T1288,
T1289, T1295, T1188, T201. T219 (tracing the scanned PDFs) stays postponed: "in the future but not for a little bit".
**1. The angler, before -> after.** Depth on lakes: 483 charts -> up to 508 (all 510 files but what he rules out), plus
T218's lakes no vector chart covers. J's seven lakes: plain, nameless -> the chart's name on the map label, card and
search, depth drawn. Charts refit here: the old fit -> the fit he marked. A chart larger than its Atlas lake (Og, T1294):
spills past the outline unexplained -> the look he picks. Info map: a charted lake's colour drops before its bands draw
and the two key colours look alike (T1307) -> the colour holds until the bands draw, two colours he picks; the Runs /
Depth toggle jumps (T1301 A) -> it stays put; a small lake's chart hidden at the opening zoom (T1301 B) -> always drawn.
**2. Lanes and files.** One orchestrator (Opus) owns the batch and sub-agents the lanes (disjoint files); a second agent
reviews each PR before it merges.
- R, the depth chart artifact (Opus; its tools stay in the planning notes `T1188/review-page/v6`): place A (the lake by
  the chart's name and position, the shore from the chart's own arcs, scale free; lake, water and background on the
  page), repacked under the page's 511-file and 64 MB publish caps; B beside the railway; C's no-fold candidate; D's
  pairs side by side; E as they were (G's units and K were ruled from pictures, 2026-11-30). Then `export_placed.py` for these charts only (empty `problems`),
  F rerun and recorded, and the page deleted on his word (Esri stills).
- D, data and pipeline (Opus): `data/curated/waters/name_variants.json` J's 7 rows (target `wbks`, the chart's name,
  source `bathymetry`, chart id, shown as the label); `pipeline/bathymetry/placings.py` the no-fold warp kind and a
  per-sheet recode (Albert Head: a 999 arc outside its 1 m line is 0.5 m, inside it 1.5 m); `pipeline/bathymetry/placed_contours.py` and the bands: that warp, H's wedge, lines thinned to
  a named tolerance so `MAX_VERTICES` holds (never raised); `data/curated/bathymetry/sheet_units.json` Moffat and Parrott in feet (sheet 2's MAX. DEPTH words);
  T218: `WHSE_FISH.BATH_LAKE_BATHYMETRIC_SP` into SOURCE, its slices drawn as lines only on lakes no vector chart covers
  (one writer, the overlap reported); `data/curated/bathymetry/placings.json` refrozen by `--freeze` from R's export.
- M, the Info MAP only (Sonnet; the card is T1328's chat, so never `InfoPanels.tsx`, `WaterViews.tsx`, `MiniMap.tsx`):
  `app/packages/map/style/layers.source.json` and tokens (the zoom hand-over, the two colours, the larger-chart look),
  then `pnpm style:build`; `ui-native/src/shell/InfoFoot.tsx` and `core/src/footPickers.ts` (the toggle's place);
  `ui/src/mapModes.ts` (the chart at every zoom); `core/src/mapKey.ts`. Every look goes to him as pictures first.
- End: the freeze, the placed lines, a side tiles build (`scripts/heavy.sh`), parity, pictures of five lakes; it ships
  with the next data release.
**3. Tests.** t1267: a lake named only by a `bathymetry` variant gets one item and the freeze takes it; with no name it
stays held. t1295: the new warp accepted, a folded one refused. t1268: Albert Head's arcs recoded 0.5 / 1.5 m by position; thinning within its tolerance
and deterministic; T218 draws nothing on a lake a vector chart covers. App: `tools/depth-zoom-handover.test.ts` (at every
zoom 0-22 a charted lake shows its colour or its bands), the toggle's place, the larger-chart look, the two colours in
`status-colours-distinct.test.ts`.
```
rtk proxy .venv/bin/python -m pytest pipeline/tests/test_bathymetry_t1267.py pipeline/tests/test_bathymetry_t1268.py pipeline/tests/test_bathymetry_t1295.py pipeline/tests/test_bathymetry_t1289_bands.py -q
rtk proxy .venv/bin/python -m pytest pipeline/tests/test_bathymetry_t1268.py -q --with-data -k "frozen_lake or vertices or thin"
rtk proxy .venv/bin/python -m pipeline.bathymetry.placings --check
rtk proxy .venv/bin/python -m pipeline.tools.audit.check_curated --waters
cd app && pnpm style:build && rtk proxy pnpm vitest run tools/depth-zoom-handover.test.ts tools/status-colours-distinct.test.ts tools/style-golden.test.ts tools/legend-rows.test.ts packages/map/src/runtime-style.test.ts packages/map/src/native-style.test.ts packages/ui-native/src/shell/InfoFoot.toggle.test.tsx
```
**4. Risks.** A new name can bind a regulation (a "Beaver Lake" rule nearby): bindings diffed on a side atlas build, any
move to him row by row. His marking is the long pole: R first; the freeze takes what is marked at the cut, the rest stays
here. T218 and a vector chart on one lake: the vector chart wins, never two sets of lines. T1328 lists T1301 / T1307: the
map half is here, the card half there. The guards stay: the gate is met by thinning; a marked chart is refit only where
this ticket says.
**5. Size and models.** About 30 files (D about 12 with T218, M about 8, R in the notes). Orchestrator, R and D Opus; M Sonnet.

## Done means
Every chart above is marked by the owner on a placing he saw, or ruled out by him in words; a follow-up placed export for
these charts only has an empty `problems` list; T218's lakes drawn; the Info map items accepted; the artifact deleted.
