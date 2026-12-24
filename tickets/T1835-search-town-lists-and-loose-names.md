# T1835 — Search finds a water by its town's own list, and names written another way

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1835 | Search finds a water by its town's own list, and names written another way | IN PROGRESS | — | the pull request, after T1834's |

Release: this release
Affects: both apps

Source: the bug hunt (r14-free-2, r25-names-2 to -7, r31-trips-1 and -2, r30-trips-1, r32-names-1 to -3) and Dawson's answers on the
All findings page.

## Owner
- [x] 2026-12-23 — r14-free-2, "Search finds nothing for “okanagan lake kelowna”": "yes", no note. T1814 and T1834 did the big waters; the
  small lakes in a town's list are here.
- [x] 2026-12-24 — r25-names-2 ("near kelowna"), -3 ("clearwater lk"), -4 ("saint mary river"), -5 ("champion lake 1"), -6 (places listed
  twice), -7 ("lost lake, whistler", "okanagan lake bc"), r31-trips-1 (one word too many), r31-trips-2 ("Lower Campbell Lake"): "yes", no note
- [x] 2026-12-24 — r30-trips-1, the Fraser picked from a town by the sea: "yes", with the note "I think Fraser maybe just shouldn't even
  show up here tidal shouldn't proplmpt being in search"

## What it does now
- The index holds one town for each water. Where a name and a town are typed and no water of that name is known there, the town's stored
  list (every named water within 25 km) is read, and the name looked for in it: "roche lake kamloops", "wood lake vernon".
- "near kelowna" shows that same list, in the order the town's own row shows it. Okanagan Lake comes first.
- "saint" is "St.", "#" counts for nothing, a comma is a space, a last "bc" is left out, and "lk" / "ck" / "crk" find every lake or creek of
  the name, not only the ones spelled out.
- When the whole text names no water and no town, it is asked again without "the" and words in brackets, then without "reservoir", then
  without "upper", "lower" and "middle". The wider part ("the", "upper", "lower", brackets) came from r32-names-1 and -3, after his yes to
  r31-trips-1, which is the same fault.
- A lake's other name with "lake" after it: "LOWER CAMPBELL" answers "lower campbell lake".
- Two points of one name within 3 km are one place in search: West Kelowna, North Vancouver.
- A town's list leaves out a water that is tidal where it passes the town: no part with rules comes within 2 km of the distance stored. On the
  staging release that is 573 rows of the Fraser, Pitt, Somass, Skeena and others, and the 16 waters that are tidal from end to end. They are
  still found by name, and their page says they are tidal.

## Checked on the staging release (r-b533cb47afd5)
- 1,582 of 1,583 pairs of a lake and a town from the towns' own lists are found (the miss: "Devil Lake Hope").
- 755 of 765 river names typed with Upper, Lower or "the" show the river; the other ten are towns' names too (Blue River, Gold River).
- "near hope" shows the Fraser first; "near steveston" does not show it.

## Not here
- 255 small lakes beside a town are in no town's list (r25-names-1): the data build leaves them out, T1839.
- "10 Mile Lake" and creek typed for river (r32-names-4, -5) wait for his answer.
