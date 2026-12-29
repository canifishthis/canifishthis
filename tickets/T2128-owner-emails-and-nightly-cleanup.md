# T2128 — the owner hears of a dead job, the Province's empty page is taken, the nightly clean-up stays small

Status: IN PROGRESS — built, in its pull request.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2128 | the owner hears of a dead job, the Province's empty page is taken, the nightly clean-up stays small | IN PROGRESS — built, in its pull request | — | the merge; the feeds worker on staging |

Release: this release
Affects: repo only

Source: bug hunt h3-1, h3-2, r1-3, h2-4, h3-3 and h1-3 (cards `hunt2-owner-mail`, `hunt2-inseason-empty`, `hunt2-behind`), owner's yes 2026-12-29.

1. From November to May every other job runs before the daily email's hour, so with the gauge job dead nothing sent that email. The hourly map
   count opens the outbox now. Gauge trouble still waits for the daily email (the owner's rule).
2. Three wake-ups in a row that reach no iPhone, though some are registered, are one message; the first that works again is another.
3. A DFO region held because its page was rebuilt says what to do. The Mac command cannot take a held region's places yet: Claude does it by hand.
4. The Province's in-season page with all nine regions' tables and no rows (a new book) is taken after three equal readings, only
   in April. A page with a table missing, a line that cannot be read, or an empty one in another month (a redesign) never is.
5. The nightly clean-up knows an old counter from its name and deletes up to 1,000 in one call; phone tokens and map records go first. No
   cron of its own: with this it needs some calls, not two for each address.
6. A silent thermometer's last temperature counts for five days (`temp_last.json`), not until the same days of next year.
