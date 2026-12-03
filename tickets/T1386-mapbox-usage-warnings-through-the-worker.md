# T1386 — Mapbox usage warnings through the feeds worker, long before any charge (after the trial)

Status: OPEN — after T1155 and only on a go (owner 2026-12-03)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1386 | Mapbox usage warnings through the feeds worker, long before any charge (after the trial) | OPEN — after T1155, only on a go | — | after the trial: find what usage Mapbox lets a program read, then the worker's check and its warnings to the owner |

Source: owner 2026-12-03, in the T1155 chat, verbatim: "we need to make sure we build in protections for over usage
that would notify me long before through the worker. this is an after trial task". Related: T1155 (the trial and its
token plan), `app/workers/feeds/` (the worker), `FEED_NOTIFY_URL` (how the worker already tells the owner, AGENTS 64).

## Why
Mapbox has no spending cap: "Mapbox does not provide the ability to cap your monthly billing", and its usage emails
"never pause your service" (Mapbox accounts FAQ, read 2026-12-03). A public token cannot be locked to our app ids,
so a token pulled from an APK spends on the owner's card. The free tier is 25,000 monthly active users on the phone
SDK, then $4 per 1,000.

## Work
1. Find what usage a program can read (a Mapbox usage or billing API and its token scope, or none). If there is none,
   the worker counts it itself: the app's map starts per day per install, sent with the feed requests it already makes.
2. The worker checks the count on its own schedule (no GitHub cron) and tells the owner through `FEED_NOTIFY_URL` at
   set marks well under the free tier (proposal: 25 %, 50 %, 75 % of 25,000 a month), once per mark per month.
3. A kill switch the owner can pull without a release: the app asks the worker whether it may ask Mapbox for tiles;
   on a no it stops (satellite off; our layers and basemap still drawn from the phone's own files, never a blank map).
   Deleting the token is the last resort and must end the same way.
4. Tests with the worker's (feeds-worker-ci gates every deploy).

## Acceptance
The owner gets a warning at each mark in a staging run with a fake count, and the kill switch turns the Mapbox map off
on a test build. Severity: cost guard. Size: M. Owner: the marks, a yes on the kill switch's wording.
