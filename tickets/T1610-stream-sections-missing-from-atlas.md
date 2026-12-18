# T1610 — 441 stream waters list a section the atlas tile has no line for

Status: OPEN — owner: see ## Owner; default: Claude categorises the 367 first

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1610 | 441 stream waters list a section the atlas tile has no line for | OPEN | — | Claude: categorise the 367; owner: atlas gap or sections outside B.C. |

Release: future
Affects: data

Source: T1593's Result (`tar -xzOf tickets/archive/closed-2026.tar.gz T1593-satellite-save-outlines-still-not-joined.md`;
lane B of 1.0.1, 2026-12-16). Evidence: `sweep2.txt` (one line per water, the 441 are the `READ` lines) in the T1593 lane's
scratchpad, `/private/tmp/claude-502/s/951979175770/scratchpad/t1593/` (may be cleared; rerun the sweep from the Result's recipe).

Of 12,147 stream waters, 441 cannot have their corridor lines read: the water lists a section (item_section), but the atlas
z12 tile at that section's own point has no feature for it. Example: Wilkin Creek, section 132939 (its sibling 132938 is
present). The app reads the same tiles, so it refuses these 441 by name (W46: never save them short). Widening the read box
by 0.01 deg changes nothing. 74 of the 441 sit within 0.003 deg of 49 N (the border); the other 367 are not categorised.

## Work
1. Categorise the 367 (Claude): per section, is the point inside B.C.; is a feature for it missing from the atlas at any
   zoom or only z12; is the section a duplicate or retired id. Write counts and names into this ticket.
2. The 74 on 49 N: are they sections outside B.C. (then the water must not list them) or atlas features dropped at the border.
3. Fix at the source the owner picks (atlas build or the water's section list), then rerun the sweep: 0 read failures.

## Acceptance
The sweep reads every stream water's lines (0 of 12,147 refused), or each refusal is a named, owner-approved case.

Depends: T1593 (closed). Size: M. Owner: yes (the decision). Default: categorise the 367 first (Claude).

## Owner

- [ ] 2026-12-16 — Is the gap an atlas/tile gap (fix the atlas build) or sections outside B.C. (drop them from the waters)?
  A: atlas gap; B: outside B.C.; C: a mix by category. Default: C, after Claude categorises the 367.
