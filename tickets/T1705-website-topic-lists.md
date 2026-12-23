# T1705 — The website's topic lists name the right waters

Status: IN PROGRESS — built, in its pull request (on top of PR 1151)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1705 | The website's topic lists name the right waters | IN PROGRESS | — | the pull request |

Release: next release
Affects: web app

Source: the bug hunt of 2026-12-22. Dawson confirmed each one on the All findings page (2026-12-22, "yes" to every row; no notes on them).

| hunt ref | what was wrong | now |
|---|---|---|
| r2-site-2 | the salmon list held one water, for the "Salmon" in a place name | the waters DFO's salmon tables name |
| website-x1 | "Fishing closures" held nearly every water in B.C. | only a closure of the water's own, or of the park or reserve it is in |
| website-3 | the steelhead, trout and boat lists changed with the day the site was built | read over the whole book year |
| r5-site-7 | a region's lists and "When waters are open" counted parts of a river in other regions | only the parts in the region |
| website-2 | "N waters have a rule on this" counted a water once per region | each water once |
| website-1 | every list page got a new "last changed" date at every build | the build date in the page's data no longer counts |
| r3-live-4 | waters of one name read alike in every list and in the search | each says where it is |
| r3-live-6 | titles ended "— Can I Fish…" | the app's name whole, or not at all |
| r2-site-3 | when the app could not load its data, its message and "Try again" stayed under the still water page | the still page goes as soon as the app says it could not load |

## How each list is made (`app/tools/seo/topics.ts`)
- Salmon: a section of the water has a DFO place listed by its water. The region's "everything else" row does not count: with it
  nearly every water is on the list. A closure of the rule book does not count either.
- Closures: a "no fishing" rule or a closure for some anglers that is the water's own row (rank 0), or a closure to all fishing by a
  park, a reserve or a city (rank -1). Region, zone and province rules (ranks 2 to 4) do not count.
  An entry of a zone's own table that some waters are bound to counts only where it stops all fishing: the Fraser watershed's white
  sturgeon closure put 902 open creeks on the list (r10-prs-web-1). Two winter closures of all fishing stay (296 waters): q-words-32.
- Steelhead, trout and boats: the page's sentences, as before, on the first day of every stretch of the year its rules change on.
- Bait ban and fly only: the year strip, as before (T672).

## On the real release (r-82fc4a03690c, built as of 2026-12-22)
All 19,777 waters, no problem reported by the build's own checks. Waters on each province page:

| list | before | now |
|---|---|---|
| Salmon | 1 | 1,188 (Region 6: 940, Region 1: 114, Region 2: 72, Region 5: 55, Region 3: 7, Regions 7 and 8: 1 each) |
| Closures | 19,776 | 4,146 (3,244 once sturgeon is out: worked out, not built again) |
| Steelhead | 6,464 | 6,976 |
| Trout and char | 18,441 | 18,811 |
| Boats | 7,788 | 7,850 |

Reading the year adds about a minute to the website build, while the render threads draw the water pages.

## Words and looks. Dawson, 2026-12-22, on the card with the list of small new words: "Use them all"
- The list names the two winter closures (Skeena and Nass 264 waters, Iskut 32), q-words-32.
- The salmon list's search text ends "each linking to the rule in plain words from Fisheries and Oceans Canada (DFO).", q-words-33.
- The small grey line after a repeated name in the lists ("Lower Mainland · near White Rock"), and the same words in brackets in the search.
  They are the words the water's own page title already uses.

## Found on the way, not fixed (not confirmed by Dawson yet)
- The boat list is mostly waters whose only mention is "1 line (2 while alone in a boat)". About 860 waters have a real boat rule.
