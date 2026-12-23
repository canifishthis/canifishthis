# T1739 — A water page on the website shows the right day's rules by itself

Status: IN PROGRESS — two pull requests: the day switches, then the checking sign

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1739 | A water page on the website shows the right day's rules by itself | IN PROGRESS | — | both pull requests merged |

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

## The checking sign
Dawson, 2026-12-23: "For the point it is checking for new updates it could show a spinner somewhere or something?" Shown three places in
pictures, he chose "C: a small box at the bottom".
- While the drawn page is up, a small box at the bottom says "Checking for updates" beside the app's loading fish. It goes when the app takes
  over. It moves nothing, and a press goes through it. It waits 0.3 s first, as every loading sign of the app does.
- It never turns for ever. With no connection, when the app's script does not come, or after 60 s, it says "Could not check for updates" for
  10 s and goes. A page that hides its answers says it in their place too, and that stays.
- Back online it checks again, and asks for the app's script again if it had not come.
- With scripts off there is no sign, because nothing is being checked.
- The fish is one file of the site (18 KB), so no page carries it. `app/tools/seo/stillSign.ts`.

## Measured (release r-82fc4a03690c, built for December 22)
- 37 waters opened on up to 9 later days, 276 comparisons with a page freshly drawn on that day: all the same. The review did
  226 more, from four build days: all the same. After the review the changes are stored in smaller pieces, checked again: 91, all the same.
- Download: 60 to 80 bytes more on a page with no change; about 0.8 KB more in brotli (1.4 KB in gzip) where the water closes on January 1. A
  site built in spring has bigger changes: 4 KB more in brotli. Past 10 KB (gzip) a page leaves out its last changes and covers fewer days.
- Build: about twice the drawing time of a page, by the review (0.33 s to 0.67 s), a little less since. Not timed on a whole site: the first
  staging build shows it. The GitHub job stops at 180 minutes; its build took 37 to 45 before.
- Not looked at in a real browser on a slow line: the build day's answer ("As of Dec 22") may show for a moment before the day's own.

## Owner
- [x] 2026-12-23 — Which sign while a page checks for updates? Dawson: "C: a small box at the bottom".
- [x] 2026-12-23 — "Could not check for updates" when offline, "Checking today's rules" while answers are hidden, "As of Dec 22" when a
  browser blocks scripts. Dawson, on the card "Use these three new lines on the website's water pages?": "Use all three".
