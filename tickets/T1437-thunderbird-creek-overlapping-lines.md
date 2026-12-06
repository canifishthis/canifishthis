# T1437 — Thunderbird Creek (Squamish) shows two overlapping lines

Status: IN REVIEW — owner: see ## Owner; left (Claude): second review, then merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1437 | Thunderbird Creek (Squamish) shows two overlapping lines | IN REVIEW | 8b0051cf0, e7ed4feda | second review + merge; next build shows one Thunderbird line |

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
- If FWA later names 360440012 (not changed here, review 12-06): the same name stops the rule (the name-aware branch
  makes the city line a duplicate: dropped whole, upper reach lost); a different name stops it too (the line is kept
  whole over the FWA line again, as before T1437). The overlap check (option C) that would flag either was not built.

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

## Built (8b0051cf0, e7ed4feda)
- Rule in `fwa_match.classify` (`_own_reach`, limits `_OWN_REACH_*`, each pinned by a boundary test); `build_dataset`
  joins the kept reach to the FWA line where they part, emits the name, and puts the reach on the FWA line's code
  (same name, same code), so the registry makes them ONE item, `wsc:900-105574-087851`. T664's `one_water` flag was not
  used: it is per name, and Thunderbird Creek near Harrison (also Region 2) would have merged in. Stub and the 54/114 m pieces: `added_stream_calls.json` exclude rows
  (524.3/524.4 "Drop it"; 524.1/524.2 "Newport Creek only"). A general rule for the stub was not clean: it is its own
  city channel, and counting it as thrown away (150 + 145 m) would break the owner's 200 m cap.
- Dry run of all five sources vs today's run of main: only Thunderbird changes (-2100000127 3,213 m out,
  -2100000130 1,920 m in, code 900-105574-087851, joined to 360440012 at m 1960; names: Thunderbird on 360440012, none on 360305166).
- Not shipped: 83 coastal codes (wsc only) that any regeneration moves by +1. T1246 (9ca5edb50) picked Turner,
  Tunnel and Capitol codes by hand; the generator bumps upward and cascades. The file carries the T1437 records only.
- Slugs: `thunderbird-creek-r2-3` (old item) is reported as removed by the SEO build and the one item takes a new
  slug; `thunderbird-creek-r2-2` stays
  on 360305166's item, which now reads Newport Creek (a renamed water keeps its slug, T192).

## Owner

- [ ] 2026-12-06 — After the next data build, look at Thunderbird Creek (Squamish): one line (FWA 360440012 named,
  plus the added upper reach), and 360305166 reads Newport Creek only.

## Acceptance
Next build: one Thunderbird Creek line (FWA reach named + added upper reach), no other stream changed beyond the
list the owner saw; the overlap check passes.

Depends: none. Size: M. Owner: yes (the picks above). Default: no data change until he picks.
