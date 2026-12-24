# T1759 — A river's parts start at its mouth, and an open part names the closed reserve inside it

Status: IN PROGRESS — built; comes with the next data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1759 | River parts in order; the reserve in the name | IN PROGRESS | — | the Mac's data build |

Release: this release
Affects: data, both apps

Source: bug hunt, refs `r22-marks-1` and `r25-river-1`.

**The order (`r22-marks-1`).** Parts were sorted by their highest point. A part that runs round shorter ones then came after them. On the
Beaverfoot River the closed part inside Yoho National Park holds the mouth and runs round two short open pieces. So the river's page opened on
an open piece 12 km up, and "Flows into Kicking Horse River" stood 6.6 km from the mouth. Now parts are sorted by where they BEGIN
(`topology.low_km`, `river_key`). `part.km` (a part's top) is the same as before.

**The name (`r25-river-1`).** "Davie River confluence → Source" on the Nimpkish is open, but 1.1 km in its middle is an ecological reserve,
closed all year. The place fact of such a part now has `around` (the closed areas inside it), and the app adds them to the name: "Davie River
confluence → Source, except Nimpkish River Eco Reserve". An app without this change ignores the new fact.

## What moves (tried on staging's release r-82fc4a03690c, all rivers)
| river | what changes |
|---|---|
| Beaverfoot River | opens on the closed part with the mouth; "Flows into" stands at the real mouth |
| Nimpkish River | the reserve is listed after the part it lies in; that part has the new name (the only river with one) |
| Big Creek, Wap Creek, Will Creek | a short piece inside a reserve is listed after the reserve's part |
| Burman, Bedwell, Gordon, Squamish rivers; Thelwood, Rees, Comox creeks | the side channel up the river is listed after the part with the mouth |

Nothing else moves, and no rule changes. The two pieces of ground where the Nimpkish reserve begins and ends still share one ring on the map.

## Owner
- [x] 2026-12-24 — Are these two bugs, with these fixes? → yes to each on the findings page (`isbug-r22-marks-1`, `isbug-r25-river-1`), whose
  cards said "Sort the parts of a river from the mouth up" and "Davie River confluence → Source, except Nimpkish River Eco Reserve"
