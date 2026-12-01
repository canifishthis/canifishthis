# T1355 — The SEO site test reads the day in the machine's zone, an hour off the app's B.C. clock

Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1355 | The SEO site test reads the day in the machine's zone, an hour off the app's B.C. clock | OPEN | — | the one-line fix, its review and gate, the merge |

Source: found 2026-12-01 by the 0.11 data fixes chat (a T1354 run, then reproduced on unchanged main at 07:05 UTC):
the before_pr app suite failed `app/tools/seo/site.test.ts` "each page's verdict is the app's answer for that water",
`gnis:10307: expected [ 'closed vs open' ] to deeply equal []`. The coordinator held the other chats' gates for it.
Cause: the water pages' pane renders on the app's B.C. clock (`bcNow`, UTC-7 all year since 8 Mar 2026, AGENTS /
core `clock.ts`); the test asked the app for `buildDayOf(new Date())`, the machine's zone, which vitest sets to
`America/Vancouver`, UTC-8 since 1 Nov 2026 in the shipped tz data. From 07:00 to 08:00 UTC every day the two days
differ, and on the eve of a status change (gnis:10307 closes Dec 1) the check fails. Not a fault of any branch.

## Work
Compare on `buildDayOf(bcNow())`, the app's own day. No other check in the file asks for a verdict on the clock.

## Acceptance
The file passes inside the window (07:14 UTC, 2026-12-01: 32 passed, where the old line failed at 07:05); a second
agent's look before the PR.

Depends: none. Size: S. Owner: no. Default: n/a.
