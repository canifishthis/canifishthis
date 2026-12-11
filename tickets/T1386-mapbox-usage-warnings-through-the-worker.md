# T1386 — Mapbox usage warnings through the feeds worker, long before any charge (after the trial)

Status: OPEN — 0.12.1 (owner 2026-12-11 put it in scope and picked the design; see Owner)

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

## Owner

- [x] 2026-12-11 — How the worker counts map users (Mapbox has no usage API a program can read): ticks with no id /
  a random install id / ticks with lower marks → "Random install id". So the privacy policy and the store data-safety
  answers change (a sensitive change, W69). Marks stay at the 25 / 50 / 75 % default.
- [x] 2026-12-11 — What the kill switch does on phones (Mapbox bills a monthly user for VIEWING a map, not only for
  its tiles) → "could we have a certain number of certificates or something that r2 gives out to downloads (each new
  download) we can manage that lets us know how many have been installed and if it gets dire straiughts we could block
  map loading all together with that? later we could add maplibre fallback or something but that seems bloated unless
  it becomes an issue. idk what doi you think?" Claude's proposal back (the install id is the certificate; steps:
  satellite off, new installs get no map, all maps paused; offline keeps the last answer) → "Three steps (Recommended)":
  1 satellite and offline saves off; 2 new installs get no map, current users keep theirs; 3 all phone maps paused with
  a short "Map is paused" notice, rules / lists / water pages still work. No MapLibre fallback until needed. The
  notice is a look: proposed in the app first (AGENTS 34d).
- [x] 2026-12-11 — The paused-map look (proposal/0121-rest, web pictures: A card / B top bar / C words + list) → "a
  card but also maybe we should say it is to avoid costs on my end for the free app". A, the card, with a reason line
  about keeping the free app's costs down. Words (two lines / three lines / free first) → "Three lines": "The map is
  paused." / "Maps cost us money when many people use them. We paused it to keep this app free." / "Rules, lists and
  water pages still work." Step 2 (new installs): first line "This app has no map for now.", the rest the same. The
  card hides the Key and fish buttons. Built by the 0.12.1 rest chat on lane D's seam, phone pictures after.

## Built
2026-12-11, PR T1413-picked-looks: the card is `PausedMap` (ui-native, exported; `step: 2 | 3`), words
  `PAUSED_MAP_WORDS` in core, tests. Not wired in: the state and the MapScreen / water-page wiring belong to the worker lane.
