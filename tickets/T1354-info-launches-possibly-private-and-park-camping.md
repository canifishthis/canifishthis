# T1354 — Info tab: launches next to private land shown as "possibly private"; camping reaches every water in its park

Status: IN PROGRESS — 47f74647d, f65402c90, 589c99308, 74d2145b9 (#511); left (Claude): the facts rerun and release (T1351), a look at the grey mark on a phone

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1354 | Info tab: launches next to private land shown as "possibly private"; camping reaches every water in its park | IN PROGRESS | 47f74647d, f65402c90, 589c99308, 74d2145b9 (#511) | left (Claude): facts rerun + release (T1351 step 3), the grey mark seen on a phone |

Source: T1340's owner proposals (audit 2026-11-30), answered by the owner 2026-11-30, and put in 0.11.0 ("0.11.0, after
fixes 1-5 (Recommended)", 2026-11-30).
What it means for the angler: 295 OSM launches, marinas and piers dropped today come back on 61 waters, each said to
be possibly private; "camping in <park>" reaches 3,631 park-water pairs instead of 109 lakes.

## Work
1. OSM (`pipeline/atlas/water_facts/access.py`): a launch / marina / pier within `PRIVATE_NEAR_M` (30 m) of a private
   parcel is kept, flagged `possibly_private`, never counted as a public launch; the other private rules stay.
2. BC Parks camping: a park with active camping reaches every water inside it or within 50 m of it. The fetched feed
   has no campground point (one marker per park), so distance from a campground is not possible (owner's second
   answer below).
3. The contract (`schema.py`), the export and its codec, the Info tab line ("possibly private" in plain words, AGENTS
   app-words rule) and the shared fixtures; the app draws what Python gives it.
4. The facts stage on a side build, the table diff by water, the moved rows listed.

## Acceptance
Builder tests for both rules; the export round-trips; an app test pins the finished sentence (AGENTS 33).

Depends: T1340 (fixes 1-5 merged). Size: M. Owner: no (answered). Default: n/a.

## Owner

- [x] 2026-11-30 — Proposal A (from T1340): OSM launches next to a private parcel → "A: keep, flag 'possibly private'
  (Recommended)" (2026-11-30)
- [x] 2026-11-30 — Proposal B (from T1340): camping → "B: distance from campground" (2026-11-30); the feed has no
  campground point, asked again → "Inside or within 50 m (Recommended)" (2026-11-30)
- [x] 2026-11-30 — When A and camping ship → "0.11.0, after fixes 1-5 (Recommended)" (2026-11-30)
- [x] 2026-12-01 — The Info line for an OSM point by private land (proposed: "A boat launch here is next to private
  land. It may be private.") → "Shorter": "Boat launch next to private land: may be private." (2026-12-01)
- [x] 2026-12-01 — The 93 possibly-private points on the Info map (built: text only, off the public map) → "Own grey
  mark": a separate 'may be private' mark style, with its legend line (2026-12-01)
- [x] 2026-12-01 — The camping tile ("Camping? Campground · BC Parks") now on remote creeks in big parks →
  "\"In a BC Park with camping\" (Recommended)" (2026-12-01)
- [x] 2026-12-01 — The camping tile's sub line beside Rec Sites camp sites (was "rec site · BC Parks campground too",
  built unasked as "rec site · in a BC Park with camping too") → "Keep the new line (Recommended)" (2026-12-01)
