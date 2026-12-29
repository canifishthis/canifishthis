# T2123 — Tiny fixes on the Rules page, in More, in Conditions and Facts

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2123 | Tiny fixes on the Rules page, in More, in Conditions and Facts | IN PROGRESS — built, in its pull request | — | the merge; which names win for three marks |

Release: this release
Affects: mobile app

Source: the UI audit of v1.1.0-rc.2 (2026-12-28), lists 2 and 3 of the card ui-g-tidy on the All findings page. List 1 (search, the map and its
sheets) is another ticket.

## Owner
- [x] 2026-12-28 — ui-g-tidy: Do all of these? → "Yes, all" (2026-12-28)
- [ ] 2026-12-28 — ui-g-tidy, the names of three marks (Fly only, No access, Not fishable): list 1 says "Use the names of the Key in Help",
  list 2 says "Help's names, also in the key". Built: Help says the Key's short names. Is that right?

## What was wrong
- Small wrong words, buttons and spaces: on More the words “Refresh data” looked like a button and only the icon worked; a long list of stockings could
  not be closed; the same answer stood twice on a river's Facts.

## Work
- List 2, the Rules page and More: 11 small things. List 3, Conditions and Facts: 9 small things. The words are the card's.

## What it does now
- More: the icon and "Refresh data" are one button. Settings says "Colours, units, zoom buttons and downloads". "Past gauge records" in place of HYDAT.
- A report opened from More (or About) has no kind chosen; with none picked it is sent as "Something else". From a water or a spot: "Wrong rule", as before.
- Help: a button to Settings under the line about zoom buttons (only when Help was opened from More, where Settings is). The marks have the Key's names.
- Rules: the foot says "salmon rules checked 1h ago" (the time is the same one: when the feed last read DFO's page for this water's regions). A
  Source line in Gear marks the water's own page "(this water)", never a downstream water's page. The map's button says "Show rules for this part".
- The grey "Conditions" is a little darker (5.6 to 1 on light, 6.0 on dark; it was 4.5), still grey and thin.
- Facts of a river: "Length, 60 km, Small river"; outside B.C. "in B.C." stays beside it. The tile "Salmon go up" is left out when the card over it says it.
  The river is drawn clear of the Key button: under it, or beside it for a tall river (`factsMapFrame` `key`).
- Facts of a lake: "measured 1961" under Deepest (a chart's year stays "1980 · deepest chart line"). A tap on a stocking square writes its answer under
  the calendar. The list opens at 10 lines, then "Show all 54", and "Hide dates and numbers" shuts it.
- Conditions: the watershed's days are a list to read. The Temp map's three colours are only in the Key while it is open.
- Nothing to do: the nine region rows of Offline maps. The website has no Offline maps page (T1306), and on a phone the depth charts' rows took their place (T1911).

## Known limits
- A phone held sideways: the river is not yet kept clear of the Key there.
- A stocking square is as small as its month's column (20 px at 390 wide). It takes the empty squares round it to press (44 px), but two squares side by side
  have only their own room; the answer under the calendar names the month, so a wrong tap shows.

## Acceptance
- A test per item that fails on the old code. Pictures of each changed screen: 320 and 390 wide, light and dark.

Size: S.
