# T1868 — Fish runs: which years the dates and the marks speak of

Status: IN PROGRESS — built with T1859, waits for its pull request and one new run feed

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1868 | Fish runs: which years the dates and the marks speak of | IN PROGRESS | — | the pull request, one new run feed (the owner starts it) |

Release: this release
Affects: both apps, data

Source: the bug hunt (r41-runs-1 to r41-runs-4), confirmed by the owner on the findings page on 2026-12-24.

## What was wrong, and what changes
- **"In the water" outside every date on the page** (r41-runs-1). The Birkenhead's chinook were "In the water" on August 25 beside "Apr 15 – Jun 15". The
  dates are the middle first and last day of the surveyed years; the mark needs fish in a quarter of the years. Now the dates say both: "Most years
  Apr 15 – Jun 15, some years to Sep 17", and the mark on such a day is "In the water some years". Where the Foundation's dates say that the fish come in
  from the sea that day, the row says that: it speaks of most years. A day outside the dates needs fish in at least two surveyed years (`PRESENT_YEARS`): of three
  or four years one was enough. A day inside them keeps its mark (52 runs of three or four surveys would else say "Most years" and "Not in the water").
  DFO's dates stand after "Fish get here later": they are days in this stream.
- **"DFO surveys: 25 years, 1967–1998" over counts of 2024** (r41-runs-2). The newer counts stand first, then "These dates come from 25 survey years,
  1967–1998."
- **The second of two numbered runs was dropped** (r41-runs-3): the Orford's November chum, the Rainbow's December coho. `observed` keeps both runs
  where they are of one survey site. Two sites on one stream: still the nearest one.
- **"In the water" where DFO found none for years** (r41-runs-4): eight runs on seven creeks. Where the last eight counts or more are all 0, and made
  after the last dated survey, the feed marks no day (`gone`), and the counts say "DFO found none in its last 12 counts (2013–2024)".

## Not changed
- The Foundation's runs can be marked a few days outside their dates too: the dates hold 5 to 95 % of the run, the mark needs a tenth of its peak. On
  the feed of December 21, 248 of 311 runs differ by at most ten days; the widest are winter steelhead of the north coast. "Most years" would be false
  there (it is a share of the fish, not of the years).

## How it is made again
The words are in the app. The marks need the same one run of `feeds-runtiming` as T1859. After it: look at the Birkenhead (chinook, August 25), Orford
(chum, November 25) and Railroad Creek (sockeye, September 25).

## Owner
- [x] 2026-12-24 — r41-runs-1, the words above and two years for a mark: yes.
- [x] 2026-12-24 — r41-runs-2: yes. "This should be reworked to show the more up to date date first I think"
- [x] 2026-12-24 — r41-runs-3 and r41-runs-4, with the words above: yes to both.
