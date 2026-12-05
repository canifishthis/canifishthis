# T562 — Review marks, what T545 and T541 left

Status: PARTIAL — 0f6e7607c, aed6f6a25 (2026-11-10). 2026-11-22: items 1 (the entry/rule changed-extent guard), 2 and 3 (found names, lake names in `add_mined_names`) looked at and NOT started: 1 is mark-schema + save-path work, 2 and 3 are `pipeline/atlas/registry/mined.py` + `mine.py` (the atlas lane). Each is its own ticket-sized lane. left (Claude): items 1, 2, 3 (each its own lane).

Holds the review-tool-fixes family since 2026-12-04 (T1409).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T562 | Review marks, what T545 and T541 left: changed-extent guard for older marks, found-name freeze, lake names, check list in the app | PARTIAL — 4, 5, 7 done; 6 closed; items 1 (entry/rule guard), 2, 3 open: mark-schema / atlas-registry work, not leftovers; left (Claude): items 1, 2, 3 | 0f6e7607c, aed6f6a25 | T545 + T541 lane reports 2026-11-09; plus T774, T589, T590, T773, T1037 (merged) |

Source: the T545 and T541 lanes' reports, 2026-11-09.

Done (2026-11-10, 0f6e7607c, aed6f6a25): item 5 (`proposals.side_dir` uses `_cut_slug`), item 7 except the port-clash
paragraph at the top of STATUS.md (not this lane's entry to retire), item 4 (`GET /api/review/not-landed` + the app's
banner; a file-domain save's dropped rows and commit shown), `pending.on_disk` renamed `pending.pending_on_disk`. Item 6
CLOSED — owner 2026-11-10: not wanted; `NOT_LANDED_OK` stays in code.

## Work (left)
1. "Extent changed since the mark" guard for ENTRY and RULE marks (the book's side; new DFO marks already record
   `extent_before` and are refused when the file has moved, T525): (a) `Mark.extent_before` filled for entry / rule marks
   at the save (`reuse.post_mark`, as `dfo.mark_for` does for DFO), (b) `proposals` holding a mark whose target's extent is
   neither its before nor its after, (d) a supported rename path. Re-asserting marks on apply stays the design. (c) the
   older DFO marks — owner: "i think they should just be passed? you could do a quick audit for obvious issues?" They stay
   as they are: no re-saving, treated as accepted.
   Audit (read only, 83 older DFO marks with an extent and no before): 79 OK, 3 word-check flags fine, 1 REAL:
   `1:little-qualicum-river:all-waters-unless-indicated-below` (verified 2026-11-03) — its extent is "the rest of the
   water" (`op: rest`) and the file holds exactly that, but it binds NOTHING today (0 sections, outcome "unresolved"). The
   other place that uses `rest` (Stamp River) binds. Not changed; it needs a look at why the Little Qualicum's rest is
   empty (its other places may already cover the whole river, or the rest is not resolving).
2. Found names: write the auto-accepted candidate ids into `found_name_calls.json`, move `mine.py` (today in
   `docs/curation-review/name-variants/`, run by hand) under `pipeline/`, pin the candidates digest in the
   found-names header that `pipeline/atlas/registry/mined.py` reads (T545 item 6 remainder; the atlas lane).
3. An accepted name on a lake or registry item: resolve `wbks` / `gnis` targets in `add_mined_names`
   (`pipeline/atlas/registry/mined.py`), or write the atlas's absent-names list to a file and gate on it (T545 item 7
   remainder; today the accept is refused with a reason, the safe state).
Each of 1, 2, 3 is its own ticket-sized lane (1 = mark-schema + save path; 2, 3 = the atlas lane).

## Acceptance
Each item has a test with a mutation pin; `python -m pipeline.regs.review.apply --check` stays clean on the real marks.

Depends: —. Size: M. Owner: no.

State 2026-11-22 (stopped for credits): see Status above; code c77eeb601, ledger f087c8968; branch fix/T775-review-app-leftovers. fast-fail not confirmed (was still running).

## Merged in 2026-12-04 (T1409)

Owner 2026-12-04 (T1409): List 1 "Apply all 47 (Recommended)"; the families "Combine into 14 (Recommended)".

### T774 — A DFO place cannot be saved as "not drawn, show DFO's words" (Kitimat west bank) (from T774-dfo-place-cannot-be-saved-undrawn.md)
- Status when merged: OPEN, not started (review app + marks model; related T754 one-bank places). The Kitimat "west bank" place closes 750 m of one bank all year; the mark model has no "not drawn" extent, so the fallback is mark 2786 (tributaries off, still drawn full width, east bank reads closed too, wrong toward closed). Source: second-look fix lane B follow-up 2026-11-15 night (`docs/research/second-look-fixes.md`).
- LEFT: a mark form "held, not drawn" with a reason (the place binds nothing, is named on the water's card with DFO's words, and is listed by the unplaced gate as accepted-by-owner, never silent), or build T754 first; decide when T754 is scheduled. Lane L12's proposal (2026-11-22, branch feat/T754-one-bank-places): no longer needed — owner 2026-11-16 Q12 "Both banks closed (Recommended)" and 2026-11-18 (T885) "every DFO place gets an extent".
- Owner answer 2026-11-22 23:45 (dialog), asked whether to drop it: Owner: "Keep it". Stays open.

### T589 — A cut proposal can be withdrawn (the Allco fence) (from T589-withdraw-a-mark-derived-cut-proposal.md)
- Status when merged: PARTIAL. Built 680c1d6eb, 54a06dc89 (2026-11-10): `proposal_overrides.json` entry `withdrawn: true` for `alouette_river__allco_park_boundary_signs_allco_hatchery_fence` (out of `marks.amend` / `marks.proposals`, on `marks.withdrawn_groups`, landed check unchanged at 19 waiting). Source: T532 round 6, leftover c.
- Owner 2026-11-10: "yes" — the Allco fence cut is withdrawn (54a06dc89).
- LEFT (Claude), stopped 2026-11-22 as too big for a leftover lane: a button to withdraw a proposed cut himself. The app serves exactly one write, a mark (`test_curation_review_safety.py` pins it). Needs a new mark scope ("withdraw this proposed cut", prints = the cut's anchor; schema, validators, `export` domain, the `closed_area` scope is the pattern), an `apply` writer merging those marks into `proposal_overrides.json` beside the hand-written entries (never dropping one), write-through, the button on each proposed cut, API.md. Test + mutation pin. Code c77eeb601, ledger f087c8968, branch fix/T775-review-app-leftovers. Size S-M.

### T590 — Cut pickers offer this water's cuts first, and the nearest existing cut (from T590-pickers-offer-this-waters-cuts-first.md)
- Status when merged: PARTIAL. Built af76fda95 (2026-11-10: search puts this place's waters first; nearest-existing shown, `dfo.nearest_cut`, `NEAR_M` = 200 m), c77eeb601 (2026-11-22: one-click "use it" in the PLACE editor, `NewSplits`, `dfoExtent.useExistingCut`; not looked at in a browser). Source: T532 leftover d.
- Owner 2026-11-10, on T573: "if one is near one that already existed use the already existing one … applies to the pickers' proposals in general".
- LEFT (Claude): item 3, stored suggestions: `dfo_fix_proposals.json` is hand-written; a proposed new cut within 200 m of an existing one is proposed AS the existing one, the distance said; each row's geometry checked against the cuts within 200 m. Tests; the 200 m lives in one place. Size M.

### T773 — A tidal boundary cut written from a mark always reads "tidal boundary"; the owner's name is lost (Kitsault) (from T773-tidal-boundary-name-on-mouth-rows.md)
- Status when merged: OPEN, nothing built (pipeline + review app; small). Source: owner note on mark 2682 (Kitsault River); second-look fix lane B 2026-11-15 night. A `mouth` row written by a mark gets the fixed label "tidal boundary" in code.
- LEFT: a mouth row may carry a label from the mark ("tidal boundary" stays the default); the review app's tidal form has the field; the card and the cut list show it; then the Kitsault mark is re-saved with its name (unsure, for the owner's re-tick).

### T1037 — Two review readers pick a cut's position from `splits.resolved.json` by different rules, neither the build's (from T1037-one-cut-position-for-the-review-readers.md)
- Status when merged: OPEN, needs a decision on what "the cut's position" is for a reader with no extent (no build output changes until then). Source: independent review of PR #48 (T775 / T776), 2026-11-23; built T776.
- Facts: `pipeline/regs/review/audit.py` `primary_split_pos` keeps the FIRST row with neither `concern` nor `picked_up`; `curation-review/backend/reuse.py` `host_rows` keeps the LAST row with no `concern`. On the served atlas (`data/generated/atlas/full`, 2026-11-23) 190 cut ids have several rows and the readers disagree on 157 (120 several blue lines no flags; 20 one line two measures, e.g. `adams_river__adams_lake`, `area:BEDNESTI LAKE ECOLOGICAL RESERVE`; 17 with a `picked_up` row, e.g. `pennask_creek__pennask_lake` audit 0.0 vs host 1,447.27). The build never reads `splits.resolved.json`: `pipeline/atlas/reach/extent.py` `_cut_at` takes the principal line (most length in the extent's own universe), the measure nearest the mouth first, then `resolve_extent` takes the candidate nearest the rule's other end (`AMBIGUOUS_CUT_NEAREST_THE_OTHER_END`); a `picked_up` row is still a real place (`sectionizer.place_points`).
- LEFT: decide what each reader needs (the audit could call `_cut_at` with the extent's item universe; the map draws the cut where it stands, maybe every row), then one shared helper (or `_cut_at` itself), a before/after of the audit's findings and the review map's cut layer, and a test on built data on the cases above.
