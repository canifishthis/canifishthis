# T1612 — The header and the water map name a part from the same set of entries

Status: OPEN — 1.0.2 — fixed in the cloud lane's PR; left: merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1612 | The header and the water map name a part from the same set of entries | OPEN | 1038190d1 | 1.0.2 — left (Mac): merge the PR |

Release: next release
Affects: data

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

## Decision (cloud lane, 2026-12-17)
The water's entries are the JOINED list (owner 2026-11-26: joins happen in the front end), wherever a reading joins pieces; with no
reading nothing joins (`mergeNav`), and the raw parts are then the entries on both sides.
- One function, `nameEntries` (`core/src/place/compose.ts`): the header's `composedName` and the map's `placeName` both name their
  entries through it, so a count (rule 3's km, T1473's "only one part inside it") is made one way.
- (review) The subtitle is not drawn: its one caller, `partLabels`, only tests whether it contains the choice's text, to pick the `full` (screen-reader) label; the shown short label already took the map's names. So the visible effect is small. The gap was the SUBTITLE: it was always named from the raw parts (`partNameOf(…, null)`), so a join read "Inside <area> (km
  63.5–66.6)" there and "Inside <area>" on the map. `subtitleOf(inp, names)` now takes the map's names as `partLabels` and `headerOf` do.
- Not changed: `mergedOf` (the closed-banner list, `banner.ts`) still names raw parts: its callers hold no names. Left for a ticket if a
  live water shows it (none does today).
- Test: `regs/header.test.ts` "(T1612) a join that changes the count…" (two pieces joined inside an area): fails when `subtitleOf` ignores the names.
Does not change a regulation answer: it is the wording of a part's name in the subtitle only, and only where a join changes the count.
