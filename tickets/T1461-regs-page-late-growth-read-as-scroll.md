# T1461 — A regs page that grows after it held still can be read as the reader's own scroll

Status: IN REVIEW — merged in #1064 (a9244b122); owner: see ## Owner (the phone check, line 72 of T1600's 1.0.1 pass; tune `START_DONE_MS` if it feels slow); ticket sweep 2026-12-17 (owner: "All as proposed")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1461 | A regs page that grows after it held still can be read as the reader's own scroll | IN REVIEW | a9244b122 | owner: the phone check on the 1.0.1 build (T1600 line 72) |

Release: this release
Affects: both apps

Source: T1060 item 4's rest, moved out of 0.12.0 batch 1 by the owner 2026-12-07 ("0.12.1"). Batch 1 (e88644b50) fixed
the first half: a jump records the page end it may clamp to, so a clamped start jump is not taken for the reader's
scroll when the page grows before the scroll event.

## Work
Late fonts or images, and page growth after a still page with nothing coming, are not covered by the start-link follow
(T1049 "not covered"). The follow needs a rule for when the page is done growing (core `startTick`), tuned on a phone,
so growth after that point moves the page to the start again and never reads as the reader's scroll.

## Acceptance
A test where the page grows after it held still keeps the start in view and fails without the change; a phone check
on a regs page with a slow picture. Size: S-M. Model: Sonnet. Owner: no.

## Built (2026-12-17, cloud lane B1)
- Core `startTick`: a start is DONE only after the page held still `START_DONE_MS` (1.5 s, was `START_STEADY_MS` 300 ms). While the follow lives, growth that moves the target or the landing makes it jump again, so a late picture or font no longer leaves the section off the top. `START_STEADY_MS` stays for the jump-again-after-a-scroll-off rule.
- Tests (`startFollow.test.ts`): a page that grows 1 s in jumps again and lands on the new top (fails with the old 300 ms); one that holds 1.5 s is done. The older "held at" times moved from 300 ms to 1.5 s.
- Not done: the phone check, and the value 1.5 s is a first guess to tune there.

## Owner
- [ ] 2026-12-17 — the phone check of a regs start link on a page that grows late: T1600 line 72.
