# T1920 — Region pages: true lists and counts; the gauge text Google shows

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1920 | Region pages: true lists and counts; the gauge text Google shows | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: five bugs of the All findings page (bug hunt round 45).

## Owner
- [x] 2026-12-24 — isbug-r45-website-1, "“Steelhead regulations in Region 4” lists waters with no steelhead rule": "yes"
- [x] 2026-12-24 — isbug-r45-website-2, "The steelhead list of the Skeena region stops at the letter F", with the suggestion "Show all names, split by
  first letter, as the region pages do.": "yes"
- [x] 2026-12-24 — isbug-r45-website-3, "The region pages count parts of rivers as streams": "yes"
- [x] 2026-12-24 — isbug-r45-website-4, "“Fewest open in the week of Jan 1”, where nothing changes all year", with the suggestion "New words: “97%
  open all year”.": "yes"
- [x] 2026-12-24 — isbug-r45-website-6, "Google cuts off our text for every gauge page": "yes"
- [x] 2026-12-24 — the words, asked on a card: he chose "B: numbers, weather, fishing rules" = "Coquihalla River Below Needle Creek (08MF062): flow
  and level now, the last 7 days, and the weather, with the fishing rules nearby. Free."

## What it does now
- Steelhead lists: a sentence that names steelhead only to leave it out ("trout and char other than steelhead", "not counting steelhead", "no
  steelhead rule applies") does not put a water on the list. "Other than a hatchery steelhead" is still a steelhead rule.
- A topic list shows every name. Over 400 names it has the same "Waters by first letter" links as the region pages; the names stay on the one page.
- The year table counts each water once. A river with three parts gives a third for each part, so its share open is still true.
- When the most and the fewest are the same number, the line says "97% open all year." It says 100% or 0% only when it is exactly that.
- A gauge page's text for Google starts with the gauge's name and is whole: it fits for all 456 gauges ("Free." is left out where it does not
  fit). The build stops on a text that is cut off, or that says "forecast", because not every gauge has one.

## Seen on the real data (the staging release, all 19,777 waters)
- Region 4 has no steelhead list any more. Regions 7 and 8 list 13 and 4 waters (Morice and Skeena stay in Region 6's list of 1,910).
- Region 1: 2,376 waters, Streams (1371), Lakes (1004), "97% open all year."; before, Streams (1601).

## Not here
- The park names (isbug-r45-website-5): T1921.
