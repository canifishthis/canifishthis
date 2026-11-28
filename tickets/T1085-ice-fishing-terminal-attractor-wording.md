# T1085 — Ice fishing says "terminal attractor" where the Gear tab says "hook"; the page shows neither word consistently

Status: IN REVIEW — owner: see ## Owner (PR #415 with T1096; the wording waits for his pick).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1085 | Ice fishing says "terminal attractor" where the Gear tab says "hook" | IN REVIEW — 0.10.0 | #415 | owner picks the ice wording; one re-cut + one gate after |

Source: the 0.9.1 chat, 2026-11-24, PR #130 (T1050): clause `zp:allowable_methods.r2b`.

## Work and acceptance
A rule's label (Sources sheet, the rule's sheet) and the Methods tab's line say its clause's own members, in the book's
order (`gear.ATTACHMENT_LABELS`, one line each); the book's words stay in the rule's quoted text. A wording test.
- Province rule `r6` ("only one hook, one artificial lure OR one artificial fly"): "At most 1 terminal attachment per
  line" -> "At most 1 hook, lure or fly per line".
- Ice rule `r2b` ("one lure, artificial fly or other terminal attractor", no hook): "...at most 1 terminal attachment per
  line, while ice fishing" -> A "...at most 1 hook, lure or fly per line, while ice fishing" (a lane's pick, widens the
  rule by a hook) or B "...at most 1 lure, fly or other attractor per line, while ice fishing" (the book's list; built).
- Waters: as T1050 counted in r-0aec88ed3edb: 590 gear frames, 7,549 named waters, 702,682 unnamed sections.

Severity: low (wording). Release: 0.10.0 (owner 2026-11-28 10:28, about T1085, T1096, T1214, T1221: "All of these
(Leftovers I am not doing today, and why:) will go into 0.10.0 I think"). Size: S. Owner: yes (the wording).

## Owner
- [ ] 2026-11-28 — Pick the ice rule's wording, A or B above (pictures ice-before / ice-A / ice-B in chat).
- [x] 2026-11-26 — A build chat runs `python -m pipeline.tools.mini_release --write` (the fixture re-cut) once per branch, under the lock → "Yes" (2026-11-26; T1085, T1096, T1168)
