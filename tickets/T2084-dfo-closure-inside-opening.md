# T2084 — A DFO closure inside a salmon's open season closes its days

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2084 | A DFO closure inside a salmon's open season closes its days | OPEN | — | the fix (feeds worker and its Python twin) |

Release: this release
Affects: both apps, data

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-dfo-inside on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).

## What was wrong
- A DFO closure inside a salmon’s open season would be ignored. If DFO lists coho as open from September 1 to December 31, and adds a second
  coho row that closes it from October 10 to 20, the app shows coho open on all those days.

## Work
- When one salmon has an opening and a closure on the same day, the row whose dates lie inside the other decides. Where neither does, the
  app says to check DFO.

## Acceptance
- A test that fails today and pins this: Coho shows closed on the days that the closure covers.

Size: S.
