# T1096 — Methods: the page's ice-fishing clause carries no citation (the source is known to the pipeline only)

Status: DONE — merged to main in PR #415 (1cb808909) on 2026-11-28, with T1085; his look is done. NOT verified: the 7 `--with-data` tests of test_answers_gear and the `_what_it_prints_is_cited` build check have not run on real province data; the first real run is the 0.10.0 re-cut.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1096 | Methods: the page's ice-fishing clause carries no citation | DONE | 1cb808909 | nothing; real-data check at the 0.10.0 re-cut; reaches anglers with the next data release (`cites`) |

Source: 0.9.1 chat 2026-11-24, a "left" line of T1050 (PR #130): the ice clause's rule was known to the pipeline only.

## Work and acceptance
A way's Source line cites every rule behind what it prints, `by` first (`cites` in the gear frame, optional: an older
release has none and cites `by`): who it is (not) for, its `while` clauses, duties (ice hut, ice hole), devices. The
build check `Way._what_it_prints_is_cited` (`model/gear.py`) refuses a way that prints a condition without it. Tests:
`test_answers_gear.py` `test_t1096_*`, `methods.test.ts` "(T1096) ...". On Dick Lake the ice line lists the ice rule
`r2` and the duties rule `r3` (B.C. Synopsis p.8): before one row on its Sources sheet, after two.

Severity: low. Release: 0.10.0 (owner 2026-11-28 10:28, about T1085, T1096, T1214, T1221: "All of these (Leftovers I am
not doing today, and why:) will go into 0.10.0 I think"). Depends: T1050. Size: S. Owner: no (the look is done).

## Owner
- [x] 2026-11-28 — Look at the ice line's Sources sheet, 1 row -> 2 (Dick Lake's rules; pictures in chat) → "Yes, merge (Recommended)" (2026-11-28). The earlier "8 rows -> 16 on Kamloops Lake" was not re-derived and is dropped.
- [x] 2026-11-26 — A build chat runs `python -m pipeline.tools.mini_release --write` (the fixture re-cut) once per branch, under the lock → "Yes" (2026-11-26; T1085, T1096, T1168)
