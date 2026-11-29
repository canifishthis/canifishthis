# T1296 — Depth charts left over from the review: place, fit and get them marked
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1296 | Depth charts left over from the review: place, fit and get them marked | OPEN | — | all of it; after 0.10.0 |

## Owner
- [ ] 2026-11-28 — Mark each new placing on the review page, or rule the chart out in words. Owner 2026-11-28: "lets add all the missing ones to a ticket we defintely can do them including rose lake the unsure one that should be near a railway. this to a ticket inlcuding the ones not done +drewdy."

## What is left (review page number, chart id, name)
Full text, reasons and tools: `night-notes-2026-11-27-planning/T1188/TICKET-DRAFT-depth-charts-left-over.md` (the planning notes, outside the repo).
- A. Never placed (12). No closed shoreline: 195 00021201 Black Lake, 196 00042001 Nitinat Lake, 198 00097901 Stave Lake, 203 00277301 Johnston Lake, 204 00285701 Bear Lake, 206 00296001 Natalkuz L. No lake found for the code: 197 00096901 Bear Creek Reservoir, 199 00158901 South Gataga Lake No. 2, 200 00185501 McIvor Lake, 201 00216001 Squirrel Lake, 202 00220501 Tatlatui L., 205 00295001 Lower Arrow L.
- B. Marked Unsure: 28 00119801 Rose Lake; owner: it "should be near a railway". Place it on the Rose Lake beside a railway line.
- C. Shape will not come right with a polynomial bend: 140 00289001 Drewry Lake (83 %; owner: "the chart is just ditorted ... it is very close just the middle is off"): needs a rubber sheet that cannot fold, a NEW warp kind the freeze (T1295) refuses today, so agree the export field first. 141 00304201 Barney Lake (68 %): the Atlas outline stops at the BC border.
- D. Hand-adjusted charts where a refit scored better but moved far: 34 McKay, 35 Myles, 36 Neilson, 56 Fifteen Mile, 29 Osoyoos, 46 Rose Valley, 30 Prior: show him each pair. Never touch 45 Og Lake.
- E. Depth-line charts (70 to 79): no shore bend may touch them; 74 00176701 Kitsumkalum and 79 00295501 Mackill were bent before this was known: his word whether to put them back.
- F. The PDF sheet matching. Owner 2026-11-28: "make sure all info on the pdf matching is recorded too." It is in T1188/sheet-match-breakdown/ (BREAKDOWN.md, sheets.csv, build_breakdown.py); the pile counts are stale against his 193 marks: rerun and record them. His rule: "yes my marks mean it is right and proven".
- G. Accepted but held out of 0.10.0 by the freeze: 00041901 Moffat Lks and 00194901 Parrott Lakes (the vector file's deepest line is deeper than the printed maximum); 00284701 Long Lake and 00153801 Island Lake (the marked lake has no item in the registry). Kamloops L. and Isaac Lake ship: the owner ruled feet. 00305201 Boy Lake is held on the owner's word (2026-11-29: "we could just remove boy lake for now and add it to the artifact fix"): its bands were refused, 19 % of its lines lie outside the chart's own shore.
- H. Band artefacts, same ticket on his word ("those can be combined too"): the straight-edged 150-200 m wedge on Trout Lake 00150501 (a long gap in the 200 m line; "fix it by using the data better"), and any other odd band shape found. Thin gaps (under 15 m) between a chart's shore and the lake outline are filled with the shore band (owner 2026-11-29: "Fill thin gaps (Recommended)"); 38 small lakes have over 5 % of their band area filled this way (`report.json` `thin_over_pct`): look at a few. Depth-line vertices are 3,910,932 of a 4,000,000 gate: the next added chart needs the lines thinned or the gate re-argued.
- I. Two small second pieces taken off their charts for 0.10.0 (no depth line falls in them): wbk:329657974 on 00130601 Wright Lake, wbk:329657984 on 00179701 North Cameron Lake. Owner 2026-11-29: "Drop both and add to ticket for the chart changes in next release".

## Done means
Every chart above is marked by the owner on a placing he saw, or ruled out by him in words; a follow-up placed export for these charts only has an empty `problems` list.
