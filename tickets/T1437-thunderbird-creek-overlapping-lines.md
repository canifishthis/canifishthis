# T1437 — Thunderbird Creek (Squamish) shows two overlapping lines

Status: IN PROGRESS — left (Claude): build the picked fix (rule, drop 145 m stub, 360305166 Newport only)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1437 | Thunderbird Creek (Squamish) shows two overlapping lines | IN PROGRESS | — | build owner's 12-06 picks: rule, drop 145 m stub, 360305166 Newport only; Trib lines stay whole |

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
- Fix option: owner 12-06 "need to make sure it wont break other stream any option". Dry run (pictures shown
  in chat 12-06, not kept: the docs picture budget is full): the rule changes Thunderbird only. Owner 12-06 picked: build it.
- Rule limits: named non-Trib added line on an unnamed FWA line; run ≥200 m within 30 m; under 30% covered; kept
  reach ≥100 m and ≥15%; ≤200 m of own geometry thrown away (blocks Gray Creek, Little Stawamus Creek).
- The 145 m leftover of -2100000127 on 360305166: owner 12-06 "Drop it".
- 360305166 (really Newport Creek): owner 12-06 "Newport Creek only" (the 54 m and 114 m city pieces stop naming it).
- Trib lines: owner 12-06 "this all feels too complicated maybe we should lean out added streams idk..." Not a
  ruling; Trib lines stay whole in this ticket. Leaning out added streams is a separate question for him.
- Build check (option C) flags 15 today, 14 after: not picked; not built here.

## Acceptance
Next build: one Thunderbird Creek line (FWA reach named + added upper reach), no other stream changed beyond the
list the owner saw; the overlap check passes.

Depends: none. Size: M. Owner: yes (the picks above). Default: no data change until he picks.
