# T1688 — Map colours and words that said the wrong thing

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1688 | Map colours and words that said the wrong thing | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22 (proof of each: its page of findings). Dawson confirmed each one there on 2026-12-22 ("yes" to every row
below). He asked first, verbatim: "Can we confirm they are bugs like ask me with questions split into obvious bug to not obvious and the
seriousness and we can go through whether they are bugs?" / "Before fixing them".

## Fixed here
| hunt ref | what was wrong |
|---|---|
| r2-web-6 | The Rules map drew every river in the "Region rules only" blue until its colours were ready. It draws them grey until then |
| r5-map-1 | On the Runs map a lake with fish passing through was the "None recorded" grey. It has the "passing through" colour, and the key shows it |
| r5-map-3 | On the Depth map the Key button's bars were black, purple and teal. They are the map's own three blues (the look of T1498) |
| r3-year-1 | A water's map coloured for a past day did not name the day. It names any day that is not today |
| web-use-6 | When live readings failed, an online computer said "Offline" and "saved on this phone". The words say what is true |
| r3-flow-3 | A gauge silent for 6 to 8 hours said the app cannot compare it. It says how old its last reading is |
| core-b-3 | The runs table did not say that a pink run comes only in odd or even years. It does |
| release-files-2 | Every management region was in the map tiles twice. Its fix is in the tile build, in its own pull request |
| r8-facts-1 | 297 creeks with falls at the mouth said "Salmon go up: Up to 0 km". They say "Cannot swim up" |

## Owner
- [x] 2026-12-22 — Are these bugs? → "yes" to each, on the findings page (2026-12-22)
  His note on r3-year-1, verbatim: "The map card shouldn't have color. Maybe? Would be easy solution. "
- [x] 2026-12-22 — The looks and words, each asked with pictures on the findings page. He picked, with no notes:
  - Steelhead through Harrison Lake (q-words-19): "a", the "Passing through" purple, with a purple square in the key.
  - A water's map on another day (q-words-20): "a", keep the colours and name the day: "Rules for Mon 15 Jun".
  - No new readings (q-words-21): "a", "The app could not get new readings." and the three lines that go with it.
  - Pink salmon years (q-words-22): "a", "Odd years only" or "Even years only" under the name.
  - A gauge with an old reading (q-words-23): "a", "The last reading is 7 hours old."
  - The second copy of the regions (q-words-24): "a", it may go; a map build on the Mac, on its own branch.
  - Falls at the mouth (q-words-25): "b", "Cannot swim up".
