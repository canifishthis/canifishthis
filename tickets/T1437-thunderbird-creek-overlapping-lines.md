# T1437 — Thunderbird Creek (Squamish) shows two overlapping lines

Status: OPEN — left (Claude): dry-run the fix over every added stream; pictures of the Trib overlaps and 360305166

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1437 | Thunderbird Creek (Squamish) shows two overlapping lines | OPEN | — | dry-run fix over all added streams + pictures for owner (Trib lines, 360305166) |

Source: owner, 2026-12-06: "thunderbird creek is very weird it has 2 streams that overlap each other and one is
unnamed but is clearly the same creek … we need to clean it up and make sure it is handled right … so next build can
generate correct data there". Investigation: `T1437-files/investigation.md`.

## Findings
- Named line is the added District of Squamish stream (blk -2100000127, 3,213 m); the unnamed FWA line 360440012
  (2,134 m) is the real creek. ~900 m overlap (mean 6 m, max 29 m); the added top ~1.9 km is not in FWA.
- `pipeline/atlas/waters/added_streams/fwa_match.py`: partial match needs 30% on FWA, Thunderbird is 29.2%; the
  trim-to-own-reach step runs only when the FWA line has a different name, never when unnamed.
- FWA 360305166 (really Newport Creek) also reads "Thunderbird Creek" from two tiny city pieces (54 m, 114 m).
- 14 added streams run ≥200 m on an unnamed FWA line (10 are "Trib" lines kept whole by rule); Meighan Creek
  -2100000128 overlaps 360440012 by 274 m.

## Work
1. Dry-run the classifier change (named added line partly on an unnamed FWA line: keep its own reach, name the FWA
   line) over every added stream; list each stream whose output changes, with before/after.
2. Pictures (web first) of Thunderbird, the 10 Trib overlaps and 360305166.
3. Owner picks; then build the rule, a build check that fails on such overlaps, regenerate the added-streams file.

## Owner questions
- Fix option: owner 12-06 "need to make sure it wont break other stream any option" — any option, once the dry run
  shows no other stream breaks.
- Trib lines same trimming? Owner 12-06: show me first.
- 360305166 wrong name? Owner 12-06: show me first.

## Acceptance
Next build: one Thunderbird Creek line (FWA reach named + added upper reach), no other stream changed beyond the
list the owner saw; the overlap check passes.

Depends: none. Size: M. Owner: yes (the picks above). Default: no data change until he picks.
