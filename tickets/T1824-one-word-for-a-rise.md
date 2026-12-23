# T1824 — One Conditions page said "Rising" and "Little change expected" of the same gauge

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1824 | "Rising" over "Little change expected" for one gauge | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt r12-contradict-1, 2026-12-22. 25 of 367 gauges could do it that day (Little Qualicum River, under Change).

## What was wrong
The page's headline says "Rising" from 1.25 times today's flow. The feed calls a gauge's run steady until it moves by its own, wider limits,
and the gauge's line repeated that: "Little change expected."

## What changes
The gauge's line, the note of its models and the shared gauge card use the headline's limits (`saidDir`): "Rises to about 55% more than
today's flow by Thu ...". The feed is unchanged.

## Owner
- [x] 2026-12-23 — Should both lines say the same? (findings page, isbug-r12-contradict-1) "yes"
- [ ] 2026-12-23 — His comment on the picture: "the text here is very long maybe we should make it smaller and collapsed and have it open".
  Pictures of a shorter text go to him first.
