# T1739 — A water page on the website shows the right day's rules by itself

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1739 | A water page on the website shows the right day's rules by itself | IN PROGRESS | — | the pull request; the copy for 1.1.0 |

Release: this release
Affects: web app

Source: r3-live-1 of the bug hunt of 2026-12-22 (Dawson: "yes"). His words on the first fix, which only hid old answers, 2026-12-23: "For
1/3 this feels janky like the pre generated stuff is causing a lot of issues. We want it still but maybe all the date switches should be
built in logic to the pages?" and "This will be ready for Jan 1". The first fix (branch of T1705) is dropped for this one.

## The bug
A water's page is drawn on the day the site is built, and said "Today" with that day's answers on every later day, until the app had
loaded. On January 1 about 1,600 waters close (8 in 100 of the waters looked at), so each of those pages would first say "Open".

## Now
- Each page carries what is different on each later day its answers change, and picks the reader's day (B.C.'s) before the app has loaded.
  The days come from the release: B.C.'s rules, DFO's salmon dates, and three weeks before a closure, when the page begins to say it.
- It covers 120 days from the build, never past the book's last day (March 31, 2027).
- The day itself ("Today, Jan 3") and the mark on the year bars are set by the page. Sunrise and sunset hide until the app has loaded.
- A day the page cannot speak for: the answers hide and it says "Checking today's rules". That is after its last day, before the day it was
  made, when the page is not as it was built, and from the day after the build on 498 waters whose rules go by weekday or by the hour.
- With scripts off, the page says "As of Dec 22".
- In-season notices still come with the app. Search engines and link previews read the build day's page, as before.

`app/tools/seo/days.ts` (what is stored), `daysScript.ts` (what the browser runs), `pane.tsx` (the drawing).

## Measured (release r-82fc4a03690c, built for December 22)
- 37 waters opened on up to 9 later days, 276 comparisons with a page freshly drawn on that day: all the same. The review did
  226 more, from four build days: all the same. After the review the changes are stored in smaller pieces, checked again: 91, all the same.
- Download: 60 to 80 bytes more on a page with no change; about 0.8 KB more in brotli (1.4 KB in gzip) where the water closes on January 1. A
  site built in spring has bigger changes: 4 KB more in brotli. Past 10 KB (gzip) a page leaves out its last changes and covers fewer days.
- Build: about twice the drawing time of a page, by the review (0.33 s to 0.67 s), a little less since. Not timed on a whole site: the first
  staging build shows it. The GitHub job stops at 180 minutes; its build took 37 to 45 before.
- Not looked at in a real browser on a slow line: the build day's answer ("As of Dec 22") may show for a moment before the day's own.

## Owner
- [ ] 2026-12-23 — Are these words right: "Checking today's rules" while the page waits for the app, and "As of Dec 22" with scripts off?
