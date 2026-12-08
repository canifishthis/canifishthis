# T1461 — A regs page that grows after it held still can be read as the reader's own scroll

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1461 | A regs page that grows after it held still can be read as the reader's own scroll | OPEN — 0.12.1 | — | a "page is done" rule in core `startTick`, tuned on a device; a test that fails before it |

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
