# T1752 — Creeks that only mark the end of a rule, and the licence above a lake

Status: IN PROGRESS — built; needs the data build on the Mac before it merges

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1752 | Leave out a creek named only as a rule's end; the Classified Waters licence climbs through a head lake | IN PROGRESS | — | the Mac's data build, then the PR |

Release: this release
Affects: both apps

Source: the second answers audit (PR 1143), questions `q-answers-13` and `q-answers-21` on the findings page. Both are Dawson's answers
of 2026-11-26 (P2 and P5, docs/OWNER-RULINGS.md) that were written down as built and were not.

## What was wrong
- "No Fishing ... downstream to where Sakwi Creek enters Weaver Creek" also closed Sakwi Creek, all year.
- Streams above François Lake did not ask for the Stellako's Classified Waters licence. The law includes them.

## What was built
- **Side creeks (RULINGS T28):** one switch in the extent code, no list of creeks. A creek with no row of its own at the end of a fishing
  rule is left out with everything above it. "Including X" in the rule's own words takes it in, now on whichever side of the cut the map
  draws the creek's mouth (found by the second review: without this Kirkup Creek could have lost its all-year closure).
- **Licence (RULINGS T27):** the licence walks through the head lake as the fishing rules do. A classified water above keeps its own.
- POLICY_VERSION 61 (60 is PR 1141's).

## What the Mac's binding diff should show, and nothing else
| creek | loses the main river's |
|---|---|
| Sakwi and Cohen (Weaver), Banon (Chemainus), Parker (Nitinat), Little Oyster (Oyster), Kay (Salmon, 1-10), Fleet (San Juan), Laib (Cultus) | closure |
| Bugaboo (Gordon), Lamprey (Morice) | closure and fly-only rule |
| Kirkup (Jordan) | "upstream of Kirkup Creek" closure, bait ban and release; it stays closed all year |
| Saunders (Heber), North Anzac (Anzac) | fly fishing only |
| Ben Abel (Dutch) | trout and char release |
| Goat (Atnarko) | "no powered boats" |
| Nilkitkwa River (Babine), Glacier (Kitsumkalum), Limonite (Zymoetz) | guiding days for visitors from outside Canada |

Everything that flows into each creek moves with it. Licence: about 7,000 km more streams, all above François, Lakelse, Yakoun and Lower
Elk lakes, by the audit's estimate. Another classified river with a head lake may move too (Kitsumkalum, Kitwanga, Kwinageese): that
follows from the same answer. List them with their length, and show Dawson if it is much more than 7,000 km. Cameron Creek (Mitchell)
may gain the "including Cameron Cr." rules. Must NOT move: Mobbs Creek (Lardeau), Sitkatapa Creek (Burnt Bridge), Holt, Hemmingsen, North White, Macleod, and the
class of Limonite Creek and Brittany Creek.
T1676, in the same pull request, moves the licence unit of Limonite Creek (to Zymoetz B) and of Sitkatapa Creek on purpose.

If any other creek moves, stop and read its row's words before going on. Goes in the one data build with T1675, T1676, T1751 and PRs 1141
and 1224; whichever of these merges later settles POLICY_VERSION and the RULINGS numbers.

## Owner
- [x] 2026-11-26 — P5: "yes to leave out x unless including is what i want but we need to implement it in the extent level like by having
  changes to op maybe? need it to be low level"
- [x] 2026-12-22 — "Now that you see the sizes, should both be built?" → "Only the licence", with the note "need more info for this "
- [x] 2026-12-22 — "Is a creek closed when the book only names it as the end of a closure?" → "No, leave these creeks out", with the note
  "i think none of these are included" (both picked on the findings page)
