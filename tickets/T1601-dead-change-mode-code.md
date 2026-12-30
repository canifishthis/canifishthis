# T1601 — Remove the dead Change-mode code the Info tab (T1189) left

Status: OPEN — 1.0.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1601 | Remove the dead Change-mode code the Info tab (T1189) left | OPEN — 1.0.1 | — | delete the unreachable Change code and the `change` colour domain; add the owed request-walk pin for "conditions \| a forecast day" |

Release: next release
Affects: both apps

Source: T1189 (Info tab, built and shipped in v0.10.0, closed in the T1599 clean-up 2026-12-15): "Left for a later cleanup: the Change code that nothing can reach now". T1189 dropped Change everywhere a day is picked, and a link naming Change opens on Now.

## Work
1. Delete the Change code nothing can reach: core `conditions.ts`, ui `panel/change.ts` and `donor.ts`, data `panel.ts`, `ConditionsPanel`, `DonorPanel`, and the `change` colour domain. Find each use with a search first; keep anything still read by Flow, Level or Temp.
2. Add the request-walk pin for "conditions | a forecast day". The walk could not run in T1189 because its tracker never sees the maplibre worker finish; run it on the Mapbox phone engine, or pin the request in a unit test.
3. Remove the matching tests and fixtures; no test may be deleted without its code going.

## Acceptance
- `pnpm check` and the unit tests pass; a search for the removed names finds none.
- A link that names Change still opens on Now (the existing test stays).
- The request-walk pin exists and passes.

Depends: none. Size: S. Owner: no. Default: delete.

## Cloud lane B1 finding (2026-12-17): NOT dead, nothing deleted
The ticket's premise does not hold on this tree. T1189 (2026-11-28) dropped Change, but T1304/T1401 (2026-12-04, owner "A: 4th segment + Key chip") put it back: Change is the fourth segment of the Conditions picker on the map and in the card (`footPickers.ts` `CONDITIONS_PICKER`, `ConditionsFoot`, `CardPicker`), `horizon=change` links parse (`appLink.test.ts`), the map's `change` colour family is in `build-style.mjs` and `DonorPanel` draws its ramp. `ConditionsPanel` is the water card's Conditions view (`WaterViews`), and `data/src/panel.ts` is read by the spots code. Deleting any of it would remove a shipped feature. Left for the owner: is Change meant to go (then say so and this becomes a real feature removal), or is the ticket stale (then close it)? The request-walk pin (item 2) is still owed and unbuilt.

## Owner (2026-12-17)
- [x] 2026-12-29 — may this come after 1.1.0 (asked with a list of 15 leftovers)? "All of these seem good but we will want to go through
  them before working on them to make sure after 1.1.0 is out". Not to be started before he has gone through it.
- [ ] Should Change go (reversing T1284), or is this ticket stale? → "That question you asked I'm not sure. Idk tickets off top of head". Not decided: nothing deleted; the ticket stays open for a later decision.
