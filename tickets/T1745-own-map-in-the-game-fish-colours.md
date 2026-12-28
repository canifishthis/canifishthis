# T1745 — Closed waters are blue on their own Map after Salmon is picked

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1745 | Closed waters are blue on their own Map after Salmon is picked | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22 (r14-behind-1). It is on the live website (1.0.0) too.

## What was wrong
Pick Salmon on the Rules map, then open a water. Its own Map (the Map tab, or the map beside the card on a computer) drew every water in
one light blue, a closed one too. In the Rules key blue means "Region rules only", and this map has no key. Lost Lagoon, closed all year,
was blue beside a page that says Closed. About 1,300 waters are closed to everything. The page itself was right.

## Cause
The water's own map was given the browse map's colouring (`mm.modes`, Salmon) but not the salmon answers, so every water got the
"no answer" colour.

## Fix
`mapModes` also gives `waterModes`: the Game fish colours, whatever the browse map shows. The water's own map uses those. The browse map
keeps Salmon.

## Owner
- [x] 2026-12-23 — Fix closed water shown blue on its own Map after you pick Salmon? → "Yes, fix it now" (the option on the card: "a
  water's own Map always uses the Game fish colours")
