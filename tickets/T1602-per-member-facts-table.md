# T1602 — Data: a facts table per panel member (from T1560)

Status: OPEN — data release

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1602 | Data: a facts table per panel member (from T1560) | OPEN — data release | — | add a `panel_member` table (distance, side, magnitudes, share, trust) to the release so the connection facts return for every headline gauge |

Release: future
Affects: data

Source: T1560 (the connection section shows another gauge), closed DONE in the T1599 clean-up 2026-12-15. Its "DATA TICKET DRAFT (post-rc.3 rebuild, no number yet)" was never filed; this is that draft.

The release carries distance, side, magnitudes, share and trust for `section_gauge` only (the one gauge matched to the reach). The headline is the whole panel's estimate, so the connection facts cannot be shown for the other panel gauges. In rc.3 the facts table (distance, here, at the gauge, share, so it shows, the sentence) was dropped from the card, with the owner's word ("Ship it (Recommended)", 2026-12-13); the member map draws the headline's core members without per-member facts.

## Work
1. Add a `panel_member` facts table per section: for each panel member, distance, side, magnitudes (here and at the gauge), share and trust. Build it in the pipeline from the same inputs as `section_gauge`; one source of truth for both (AGENTS rule 24).
2. Carry it in the release and read it in the app from one load path; the schema change needs the release-format steps the other tables follow.
3. Only after the data is in a release: decide with the owner whether the facts table returns on the card (a UI change: AGENTS 34d, options built in the app first).

## Acceptance
- The release holds one row per panel member of every section that has a panel; counts per section match the headline's members; a test pins the Fraser section (CPR Bridge at Mission) with both its primary gauge and a second member.
- The pipeline check for the new table passes; `section_gauge`'s row equals its `panel_member` row.

Depends: the 0.12.0 rc.3 panel map (T1560). Size: M. Owner: no for the data; yes for any card change (step 3). Default: data only, no card change.
