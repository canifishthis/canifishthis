# T2209 — Four rule fixes from the check of 1.1.0 against the book

Status: IN PROGRESS — built, in its pull request; it shows after the Mac's data build (a new atlas, from step 3).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2209 | Four rule fixes from the check of 1.1.0 against the book | IN PROGRESS | — | the Mac's atlas and data build, the answers diff read against the list here, his check cards; merge |

Release: this release
Affects: data

Source: release r-320ad7c78d1a read against the December book (round 4). Owner 2027-01-02, findings page: `hunt4-ditch-creeks` yes, with the note
"fix in 1.1"; `hunt4-st-leon`: "The upper falls, in 1.1.0"; `hunt4-sitkatapa`: in 1.1.0; `hunt4-small-words` yes, with the note "in 1.1".

## 1. Creeks that reach their river only through a ditch (RULINGS T31, `canal_passes.json`)
- **Salmon River, Region 3 (p.32)**: 24 unnamed creeks above Falkland, 28 km, close July 30 to September 15 as the river does "including
  tributaries". The drain (355997046) had no way out in the graph, because it carries the river's own code and ends on a side creek.
- **Kootenay River (p.37)**: burbot are released on Wynndel Creek (`gnis:3073`) and on three unnamed side creeks of Porthill Creek. Wynndel Creek also
  gets the rules Duck Lake's row gives its tributaries (bass 3 a day, released May 15 to June 15; yellow perch 20; no powered boats).
- **North Alouette (p.25)**: one unnamed creek (356341809) opens May 1 to June 30. It flows into Blaney Creek, below 216th Street; the
  atlas had also joined it to the river above the street, through a ditch it took away.
- Never on the list: the Quinsam Diversion (354089001), which would close a creek all year.

Tried in the cloud on B.C.'s own stream lines, with the repo's graph, prune and walk: these lines move and no other in those basins.

## 2. St. Leon Creek, Region 4 (p.39)
The closed part ends at the upper falls, about 520 m further up (GOTCHAS, and a question for the Province in BOOK-QUESTIONS).

## 3. Sitkatapa Creek, Region 5 (p.43)
No Classified Waters Licence or Steelhead Stamp from March 1 to May 31 while steelhead is closed. The creek keeps Burnt Bridge Creek's
licence (T28), and the licence now also sleeps under the Atnarko row's steelhead closure, the one that binds the creek.

## 4. Words beside right rules
- **Okanagan River**: "No powered boats", without the two oxbows; the same for the titles of its other five rules and of one rule of
  Upper Arrow Lake's tributaries. A place on another water is no longer named alone when the rule also holds on the row's own whole
  water. Two more rows have the same shape and lose their place too: Koocanusa Reservoir's five rules ("Kootenay River, between …", though
  they hold on the reservoir) and one rule of the Fraser upstream of Mission (its row's name says where).
- **Kitimat River** above the Highway 37 bridge and 23 creeks, June: no "Until Jun 30" under "Keep 5 trout and char today".
- **Sowerby Lake**: "only 1" on the rainbow trout, as on Whitetail Lake.

## What the answers diff should show
Only the waters above. Read with care: the old channel of the Kootenay at Creston (line 356457399, 7 km, not a
piece of the app in r-320ad7c78d1a). The East Branch's walk now reaches it through Wynndel's ditch; if the new atlas keeps the line, it may get the
burbot release and Duck Lake's rules too. Anything else is read before the release.
