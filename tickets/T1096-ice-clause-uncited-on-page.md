# T1096 — Methods: the page's ice-fishing clause carries no citation (the source is known to the pipeline only)

Status: IN PROGRESS — PR #415 with T1085; his look is done; left (Claude): gate, push.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1096 | Methods: the page's ice-fishing clause carries no citation | IN PROGRESS — 0.10.0 | #415 | gate, push; reaches anglers with the next data release (`cites`) |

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
