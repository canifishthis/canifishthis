# Google Play production access: the closed-test record (T1046)

Everything needed to apply for production access on Google Play once the closed test is done, kept current as the
test runs. Ticket: `handoff/PLAN/app-integration/tickets/T1046-play-production-access-record.md` (stays OPEN until
Google approves). Earlier history: T371 (the closed track) and T863 (production builds to Closed / TestFlight External).

Files in this folder:

| File | What it holds | Who keeps it current, and when |
|---|---|---|
| `README.md` | Google's rules, the clock, the checklist to apply | Claude, when a checklist item changes; the owner fills the owner fields |
| `feedback-log.md` | one row per piece of tester feedback, report or crash, linked to its ticket and the release that fixed it | every chat, at `docs/agents/START-HERE.md` step 0 (reports first): each new item is a row plus a ticket |
| `releases.md` | one row per app release since testing began, with the feedback rows it answered | every release (`runbooks/release-by-hand.md` Step 8): add the row, set "Fixed in" on the rows it closes |
| `questionnaire-draft.md` | the application form's 8 questions in form order, each with a draft answer from repo facts | Claude refreshes the numbers before the owner applies; the owner rewrites in his own words |

**This repo is public.** Nothing here may identify a tester: no names, emails, phone models tied to a person, install
ids, report ids, or quotes that point at someone. A tester is an anonymous tag (see `feedback-log.md`).

## What Google requires (read 2026-11-23)

Source: https://support.google.com/googleplay/android-developer/answer/14151465 (re-read it before applying; Google
changes the numbers).

- A **new personal developer account** must run a closed test with **at least 12 testers opted in continuously for at
  least 14 days** before it can apply for production.
- A tester who opts out and back in **restarts their own 14 days**. When applying, at least 12 must be opted in and
  must have been opted in for the 14 days before.
- **Apply** from Play Console: Dashboard > "Apply for production". The form has three parts (our drafts:
  `questionnaire-draft.md`):
  1. **About your closed test:** how easy it was to recruit testers (single choice); engagement (did testers use all
     features; did usage match what is expected in production, and how it differed); a summary of the feedback and how
     it was collected.
  2. **About your app** (not shown publicly): the target audience, as specific as possible; the value proposition; the
     estimated installs in the first year (a range).
  3. **Production readiness:** what changed from what the closed test taught; how we decided the app is ready.
- Google keeps testers' feedback under **Play Console > Monitor and improve > Ratings and reviews > Testing feedback**,
  filterable by app version. Google's tip: "Maintain a record of received feedback" (that is `feedback-log.md`).
- Review usually takes **7 days or less**. If engagement or the tester count is too low, the answer is to keep the
  closed test running and apply again.
- After approval: **keep testing** (Closed stays open), and policy compliance and a crash-free app stay on us.

## The clock

| Field | Value |
|---|---|
| Closed track opened | 2026-11-19: build 39 (0.8.3, production) rolled out to Closed (STATUS 2026-11-19 evening) |
| All testers opted in (owner, 2026-11-23) | **2026-11-23**, day 1 of 14 |
| Earliest apply date | **2026-12-07** (14 full days after 2026-11-23), only if ≥12 stayed opted in the whole time. Passed. Owner 2026-12-08: more than 12 opted in for over 14 days. Claude recommended (2026-12-08) applying now with 0.11.0 (build 50, on Closed) rather than waiting for 0.12.0: the application is about the closed test, and approval does not choose the build |
| Opted-in count today | More than 12, opted in for over 14 days (owner, 2026-12-08) |
| Exact opt-in time of the 12th tester | OWNER: from Play Console: ____ |
| Anyone opted out and back in? | OWNER: ____ (their 14 days restart; move the earliest apply date) |
| Applied on | **2026-12-08** (owner: "i clicked apply for google prod"), with 0.11.0 build 50 on Closed; the answers are `questionnaire-draft.md` |
| Google's answer | OWNER: ____ (approved / keep testing; date). Expected by about 2026-12-15 (7 days or less) |

If a tester drops out and the count goes under 12, the 14 days start again from the day it is back at 12: write the new
date in the table and in the owner to-do: a new item file in `handoff/PLAN/owner-todo/` (T1041; never `OWNER-TODO.md`
itself, which is a pointer page).

## Checklist to apply

Owner-only steps are marked **[you]**; everything else Claude keeps ready.

- [x] ≥12 testers opted in for 14 days **[you, Play Console]** (owner 2026-12-08: "more then 12 opt in for over 14 days"; whether anyone opted out and back in is still the clock table's blank)
- [x] 14 days passed: on or after 2026-12-07 **[you]**
- [ ] `feedback-log.md` current: all tester feedback reaches the owner directly (relayed in chat, or TestFlight / iOS); a
      Play Console testing-feedback item, if one ever comes, is logged too **[Claude writes the rows]**
- [x] `feedback-log.md` current for the automatic sources: `.venv/bin/python -m pipeline reports` read, every NEW item a
      row plus a ticket **[Claude]** (2026-12-08: one staging report was unticketed, now F89, the owner's T1419; the TestFlight ids cited in T1426)
- [ ] `releases.md` current through the last release on Closed, each feedback row with its "Fixed in" **[Claude]**
- [x] The newest production build is on Closed testing (0.11.0, build 50, since 2026-12-05; 0.12.0 goes to Closed when it ships), so testers are on the build we apply with
      **[you: promote; Claude may run the promote, see `runbooks/release-by-hand.md` Step 6]**
- [ ] Android vitals: crash rate and ANR rate under Google's bad-behaviour thresholds for the last 28 days
      (Play Console > Monitor and improve > Android vitals) **[you read; Claude notes the numbers in the draft]**
- [ ] Policy: Data safety form matches `handoff/PLAN/play/data-safety.md`; privacy policy URL live; content rating and
      target audience forms done; no policy warnings in the Console inbox **[you]**
      - 2026-12-08: Data safety form and App Store privacy answers done (T1122); the Location permissions declaration
        sent for Google's review (T1467: check its Policy status when Google answers)
- [ ] `questionnaire-draft.md`: every TODO filled, answers read and put in the owner's own words **[you, Claude drafts]**
- [x] Apply: Dashboard > "Apply for production"; paste the answers **[you]** (2026-12-08)
- [ ] Record the date applied and Google's answer in the clock table and T1046 **[you tell; Claude writes]**
- [ ] If refused: keep Closed running, read the reason, ticket it, re-apply when fixed

## How each file is kept up to date

- **Every chat, `docs/agents/START-HERE.md` step 0:** run the reports command; each NEW report, crash kind, TestFlight item or
  relayed tester message becomes a ticket AND a `feedback-log.md` row (status "open", "Fixed in" empty). Play testers send
  their feedback to the owner directly (owner 2026-12-05); log what he relays.
- **Every release, `runbooks/release-by-hand.md` Step 8:** add a `releases.md` row (version, date, tracks, what changed,
  feedback rows answered), then run `make fixed-in TAG=v<x.y.z>`: it sets "Fixed in" plus status "fixed" on each
  feedback row whose ticket was done at the tag. `make rc` already sets `<x.y.z> (pending, in rc.N)` the same way;
  set by hand only the rows the command lists as left alone.
- **Ticket closed outside a release** (a worker or data change): set the row's "Fixed in" to what shipped it
  (`feeds worker <date>`, `data r-…`).
- **Before applying:** refresh every number in `questionnaire-draft.md` from the log and the consoles.
