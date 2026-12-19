# T1065 — T1047 follow-ups: level-only relocated stations, too-recent stations, and the two-sided publisher change

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1065 | T1047 follow-ups: level-only relocated stations, too-recent stations, and the two-sided publisher change | OPEN —  | | planning chat 2026-11-24 |

Release: future
Affects: data

Source: the 0.9.1 chat's finds on T1047 (its restart page of 2026-11-24, in git history).

## Work
1. 08MH044 and 08MH053 are level-only and relocated: the off-rating check cannot see them. Find another test (HYDAT remarks, station history).
2. 08HA003 and 08NK026 are too recent in HYDAT to judge: say when they can be.
3. The this-year line mixes zeros for 07FD001 and 08KH019 (a two-sided publisher change). Until that is built those two rows cannot be accepted.

## Acceptance
each station has a proposed row or a written reason; the two-sided case has a test and the two rows can be accepted by the owner.

Severity: medium (a level chart against the wrong datum misleads). Release: 0.9.2. Model: Opus. Size: M. Owner: yes (accepts the rows; everything added is a proposal).
