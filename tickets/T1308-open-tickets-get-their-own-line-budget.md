# T1308 — Open tickets get their own line budget, apart from the docs budget
Status: DROPPED — folded into T1493 (owner 2026-12-09: "kill all other cicd tickets and combine them"); its open work is in tickets/T1493-files/folded.md.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1308 | Open tickets get their own line budget, apart from the docs budget | DROPPED | — | folded into T1493 (T1493-files/folded.md) |

Owner 2026-11-29 (for the next release): "make active tickets have their own credit separate from other md line credit because we might have more tickets added always but docs we don't want bloated".
Today: `app/tools/check-size.mjs` holds ONE number (`treeLines`) for docs + tickets together, so every new ticket eats the docs' room; it filled on 2026-11-29 and was raised by 500 on his word (T1306's PR).
Work: 1. two budgets: docs pages (tight, set near today's docs count, so docs cannot bloat) and open tickets under tickets/ (roomier, set from today's count plus room the owner picks). 2. the over-budget message names which one is over and its fix (docs: cut the page; tickets: close and archive, or shorten). 3. `--measure`, the guard's tests and the AGENTS line follow; the `+500` note on `treeLines` goes.
Acceptance: a new ticket never fails the docs budget and a longer docs page never fails the ticket budget; both pinned by tests on a made-up tree.
Depends: none. Size: S. Owner: picks the ticket room. Default: n/a.
