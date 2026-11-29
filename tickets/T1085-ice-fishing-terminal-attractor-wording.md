# T1085 — Ice fishing says "terminal attractor" where the Gear tab says "hook"; the page shows neither word consistently

Status: DONE — merged to main in PR #415 (1cb808909) on 2026-11-28, with T1096; wording picked (A). NOT verified: the 7 `--with-data` tests of test_answers_gear and the `_what_it_prints_is_cited` build check have not run on real province data; the first real run is the 0.10.0 re-cut.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1085 | Ice fishing says "terminal attractor" where the Gear tab says "hook" | DONE | 1cb808909 | nothing; real-data check at the 0.10.0 re-cut (see Status) |

Source: the 0.9.1 chat, 2026-11-24, PR #130 (T1050): clause `zp:allowable_methods.r2b`.

## Work and acceptance
A rule's label (Sources sheet, the rule's sheet) and the Methods tab's line say its clause's own members, in the book's
order (`gear.ATTACHMENT_LABELS`, one line each); the book's words stay in the rule's quoted text. A wording test.
- Province rule `r6` ("only one hook, one artificial lure OR one artificial fly"): "At most 1 terminal attachment per
  line" -> "At most 1 hook, lure or fly per line".
- Ice rule `r2b`: "...at most 1 terminal attachment per line, while ice fishing" -> "...at most 1 hook, lure or fly per line, while ice fishing" (option A, the owner's pick). The book's ice wording is "one lure, artificial fly or other terminal attractor"; he chose the plainer words for readers with English as a second language (the mapping `gear.ATTACHMENT_LABELS`).
- Waters: as T1050 counted in r-0aec88ed3edb: 590 gear frames, 7,549 named waters, 702,682 unnamed sections.

Severity: low (wording). Release: 0.10.0 (owner 2026-11-28 10:28, about T1085, T1096, T1214, T1221: "All of these
(Leftovers I am not doing today, and why:) will go into 0.10.0 I think"). Size: S. Owner: no (the wording is picked).

## Owner
- [x] 2026-11-28 — Ice rule wording, A ("hook, lure or fly") or B ("lure, fly or other attractor") → "We want simple text good for esl people too so A?" (2026-11-28, about 14:45)
- [x] 2026-11-26 — A build chat runs `python -m pipeline.tools.mini_release --write` (the fixture re-cut) once per branch, under the lock → "Yes" (2026-11-26; T1085, T1096, T1168)
