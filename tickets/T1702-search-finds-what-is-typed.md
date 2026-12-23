# T1702 — Search finds a water the way people type it, and a map link gives its point

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1702 | Search finds a water the way people type it, and a map link gives its point | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22. Dawson confirmed each one on the All findings page (2026-12-22, "yes" to every row below; he wrote no
notes on them). For the three marked "your call" (r2-all-2, r6-ask-4, r6-ask-7) his yes takes the suggestion shown with the bug.

## Fixed here
| hunt ref | what was wrong | now |
|---|---|---|
| core-b-1 | "region 7", "region 7a", "region 7b" found no water | they list the region's waters; 7 alone is both |
| core-b-2 | "st mary river", "fort st john" found nothing | a full stop counts for nothing |
| r6-ask-2 | "green lake lantzville" found nothing | the waters of that name in or close to that town |
| r2-all-2 | "kyle ck", "quesnel lk" found nothing | creek and lake, where no name has the text as typed |
| r2-all-7 | Near Creek could not be found | "near" is part of a name where a water's name starts so |
| r6-ask-3 | "near victoria" listed creeks near Victoria Camp | the city's own; then waters whose town is within 25 km |
| r6-ask-5 | "white swan lake" did not find Whiteswan Lake | a wrong space is a slip like a wrong letter |
| r6-ask-4 | "mission bridge" found nothing | a boundary place by its words in any order |
| r6-ask-7 | "kal lake" found nothing | a short list of everyday names, for search only |
| core-a-3 | some Google links were refused | `/search/` links and a plus for the space |
| core-a-4 | a directions link gave the start of the trip | its end; refused in words when the end is a name |

Checked on staging's list (r-82fc4a03690c): each search above, 1,261 names typed whole against the old search (none lost, the same first row, 4 bring one or more rows extra), and 148 of 148 waters that
share a name found by name and town.

## Not here
- r4-again-8 ("Hagan Arm" on Babine Lake): the other names of a lake cut into parts are left out when the data is built. It needs the data build.
