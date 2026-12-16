# T1612 — The header and the water map name a part from the same set of entries

Status: OPEN — 1.0.2 (from the review of #1021, T1473)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1612 | The header and the water map name a part from the same set of entries | OPEN | — | all (Claude): one entry list for both callers, a test that a join reads alike in both |

Source: the independent review of #1021 (T1473, 1.0.1 lane C, 2026-12-16). Not fixed there; no live water shows it today.

## What is wrong
`composeNames` (`core/src/place/compose.ts`) names a part from ALL the entries it is handed: telling alike names apart
(rule 3) and T1473's "only one part inside it" both count them. Its two callers hand it different lists:
- the regulations header, `core/src/regs/header.ts` (`partNameOf`, about line 72): every raw part of the water;
- the water map, `core/src/waterNav.ts` (about line 449): the parts after `mergeNav` has joined pieces.
So where `mergeNav` joins two pieces, a count can differ between the two, and one part can read one name in the header
and another on the map (rule 3's km, or "Inside <area>" against "<area> boundary → <area> boundary").

## Work
1. Decide which list is the water's entries (the owner's 2026-11-26 rule: joins happen in the front end) and give both
   callers the same one, built in one place in `core`.
2. A test: a water whose join changes the count (two pieces joined into one entry inside an area) reads the same name
   in the header and on the map.

Acceptance: both callers build their entries through one function; the test fails without the change.
Depends: T1473 (#1021). Severity: low (no instance in r-b533cb47afd5). Model: Sonnet. Size: S. Owner: no.
