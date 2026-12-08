# Production-access questionnaire: the answers (T1046)

Play Console's "Apply for production" form, in form order (Google's page, read 2026-11-23:
https://support.google.com/googleplay/android-developer/answer/14151465). Each box takes **300 characters or fewer**
(owner 2026-12-08, from the form). Each answer below is the text for the box, built 2026-12-08 from the owner's own
answers and the repo's facts; "Behind it" says where each claim comes from. No tester is named; the feedback rows are in
`feedback-log.md` (F = tester / report / crash rows, D = the developer's own finds, left out of tester numbers).

---

## Part 1: About your closed test

### Q1. "How did you recruit users for your closed test? For example, did you ask friends and family, or use a paid testing provider?"

Owner 2026-12-08, verbatim: "iu asked friends and friends of friuends"

**Ready to paste (161 characters; the form allows 300):**
> I asked friends, and friends of friends. I did not use a paid testing service. The website also has a "Join the test" button for anyone who wants to try the app.

Behind it: the Closed track's email list from the owner's circle (T863); the site's "Join the test" (T911) and
"Join the iPhone test" (T921) buttons.

### Q2. "Describe the engagement you received from testers during your closed test." (all features used? usage as a real user's? the differences)

Owner 2026-12-08, verbatim: "a couple users gave good constructive feedback but most people i didnt get much feedback from"

**Ready to paste (273 characters; the form allows 300):**
> A few testers gave detailed feedback with screenshots; most sent little. Android peaked at 11 daily users, iPhone had 215 sessions. They used the map, fishing rules, river conditions and saved spots, as real users would. The test was off-season, so real use will be higher.

Behind it (read 2026-12-08):
- **Android:** Play Console > Statistics, last 28 days (the owner's screenshots): daily active users 1 from Nov 19, 10-11 on
  Nov 21-22 as testers joined, then 1-5 a day, 7 on Dec 2; almost all in Canada. Total app usage time about 8 hours, the
  biggest days 1-1.7 hours. All tracks unless filtered: the owner's and Internal installs may be in it.
- **iPhone:** App Store Connect `betaTesterUsages`, last 90 days: 4 testers, 3 of them with sessions, 215 sessions, 0
  crashes, 17 feedback items. Per build (`betaBuildUsages`): 51 (0.11.0) 91 sessions, 45 45 sessions. The owner's own
  phone may be one of the 4.
- What they used: the feedback touches each part (`feedback-log.md`: rules F02, F15, F16; map F03-F07, F25; conditions
  F08-F10, F12, F17, F20; location F13, F58; saved spots F57).

### Q3. "Provide a summary of the feedback that you received from testers. Include how you collected the feedback."

Owner 2026-12-08, verbatim: "feedback was colelcted from testflight through support email and through the report system in
the app. some people directly texted me feedback too."

**Ready to paste (295 characters; the form allows 300):**
> Collected through the in-app Report a problem button, TestFlight, the support email and texts to me, plus automatic crash reports. Most was about hard-to-read words, map labels and a few bugs. Every item has a ticket: 41 are fixed in released versions, 12 more in the next one, the rest planned.

Behind it: `feedback-log.md` Counts (89 rows on 2026-12-08: 30 tester, 26 in-app report, 33 crash; 41 fixed in a shipped
release, 12 on `main` for 0.12.0, 20 in progress, 12 open, 1 answered with no change, 3 noise or declined). Nothing came
through Play's own testing-feedback form (owner 2026-11-24, 12-05). The log is complete (owner 2026-12-08).

---

## Part 2: About your app (not shown publicly)

### Q4. "Who is the intended audience of your app?"

**Ready to paste (283 characters; the form allows 300):**
> Adults who fish the fresh waters of British Columbia, Canada: residents and visitors, from beginners to experienced anglers. They use it to check if a river, stream or lake is open today, what they can keep, gear rules and river flow. Not for ocean fishing or for waters outside B.C.

Behind it: "Adults" must match Play Console > App content > Target audience (owner to check; "People" if teens are
included). Tidal water and waters outside B.C. are out of scope, and the app says so (T864).

### Q5. "Describe how your app provides value to users"

**Ready to paste (276 characters; the form allows 300):**
> B.C. fishing rules are spread over a long rule book, region rules, exceptions and salmon notices. The app puts them on a map: tap a water to see in plain words what is allowed on the day you pick, with live river flow. It works offline, is free, and has no ads and no account.

Behind it: free, no ads, no purchases, no account (owner 2026-11-19); not the official regulation, and the app says so.
"A long rule book" stands in for a page count nobody has checked against the current edition.

### Q6. How many installs do you expect in the first year? (range)

**Draft pick:** TODO (owner): pick the range. A basis, not a forecast: B.C. sells several hundred thousand freshwater
licences a year (TODO: the exact count from the province's licence statistics, source and year); website visits so far
(TODO: Cloudflare / Search Console numbers for canifishthis.ca). Choose a modest range; Google checks that it is
plausible, not that it is met.

---

## Part 3: Production readiness

### Q7. "What changes did you make to your app based on what you learned during your closed test?"

**Ready to paste (292 characters; the form allows 300):**
> Three updates during the test fixed what testers found: plainer words for gear and gauges, map labels in the right place, more place names, a clearer day picker, closed land easier to see, and a crash when adding a spot on Android. Early crashes are fixed. More fixes come in the next update.

Behind it: 0.9.0 (Closed 2026-11-24), 0.10.0 (11-29) and 0.11.0 (12-02) all reached Closed during the test
(`releases.md`). Gear and gauge words, labels and place names, the day picker and closed land are `feedback-log.md` rows
F02-F10, F15, F16, F47, F48 and F50. The Android Add a spot crash is F64 / F73 (0.11.0 build 49). The early crash kinds
are F26-F33 (0.5.0-0.6.9). "The next update" is 0.12.0: its 12 rows are fixed on `main`.

### Q8. "How did you decide that your app is ready for production?"

**Ready to paste (293 characters; the form allows 300):**
> Every change passes automated tests and a second review before it ships. Each release is tested on phones and checked on the live site. I read every crash and problem report and fix each one. iPhone testers had no crashes in 90 days, and the rules show their rule book page so users can check.

Behind it: four required checks on every pull request and a second reviewer (`AGENTS.md` W47); the emulator device pass
and the staging and production smoke tests on each release (0.9.0: 19 of 19 and 18 of 18); `python -m pipeline reports`
reads every crash and report, each one ticketed (12 rows still open, so "ticket each one" is the exact wording); iPhone
crashes from TestFlight above. Android vitals (crash and ANR rates) not read: swap them in if they are low.

---

## Left for the owner

1. Q4: "Adults" against the target age group in Play Console.
2. Q5: the no-ads / no-account wording still true.
3. Q6: the installs range, if the form asks for one.
4. Q8: the Android vitals, if you want them in; the privacy policy URL in Play Console (canifishthis.ca).
5. Apply; then tell Claude the date and, about 7 days later, Google's answer (README clock).
