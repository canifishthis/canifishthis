# T1854 — The time and the day of a forecast were wrong

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1854 | The time and the day of a forecast were wrong | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, confirmed by the owner on the findings page on 2026-12-24 (r22-phone-1, r22-phone-2, r22-phone-x2).

## What was wrong
- "Made at 09:50 PT" said 07:50 on a phone set to Toronto time, because the feed gave the time with no zone.
- The website said the same forecast was made an hour later than the app did.
- ELF gives one number a day. On the 72-hour and week charts January 5 stood at "January 4 at 17:00".

## Which side was right: the app
The Forecast Centre writes "issued at" on B.C.'s own clock (UTC-7), and only the hourly steps at UTC-8. Two proofs: a run stamped 13:22 was in a
file fetched at 20:41 UTC on 2026-10-23; one stamped 09:28 was in the staging feed written at 17:05 UTC on 2026-12-24. At UTC-8 both would be made
after they were read.

## What changes
- The feed writes `issuedAt` and `forecastIssuedAt` with the zone (`onBcClock`). Apps already installed read it right, with no update.
- The website's gauge pages read the same time, also from a file written before this.
- A run saved under the time without a zone is known as the same run: nothing is asked for or archived twice.
- A forecast of whole days stands at midday of its day in B.C. on the charts of hours, and is read out as a day, with no hour.
- The feed's own headline numbers start from the hour of issue, now one hour earlier, so a few averages move a little.

## Owner
- [x] 2026-12-24 — Are these bugs? Yes to all three, on the findings page. The card of r22-phone-x2 said: "Look at one new forecast first, then fix
  the side that is wrong." Done, above.
