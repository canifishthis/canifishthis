# T1973 — Open salmon say their last open day, and a closed one says when it opens

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1973 | Open salmon say their last open day, and a closed one says when it opens | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: findings page, `isbug-r81-twin-2` and `isbug-r81-twin-3` (bug hunt round 81). Both are neighbours of T1878.

## The bugs
- On October 20 the South Unuk River says "Coho, 4 a day, Apr 1–Mar 31". DFO closes them there on November 1, in another row.
- On January 5 the Kitimat River says "No retention of coho (Jan 1–Oct 31)". Coho opens there on April 1.

## Built (core `salmon.ts`)
- `closesEarly`: an open fish that closes before its printed end says its last open day in the place of those dates, in the trout rows'
  words: "until Oct 31, then closed". A closure by the B.C. rule book counts too (the Yakoun's closed stretch: "until Sep 30").
- `opensLater` (T1878) also answers where the printed dates run past the opening, not only where they say a whole year.
- Two fish with one limit and two last days are two rows.
- DFO's dates stay where they are right, where another open limit follows, where only a one-year fishery notice ends the season (not
  promised again, T1678), and where two parts of the water end on two days.
- No data build. The salmon file of release r-82fc4a03690c was read on every water for all 366 days: no open line prints an end that its
  water does not keep, and no closed line denies an opening, but for openings that only a one-year notice gave.

- Second-agent review, one round: no wrong answer against main. In that release no page joins stretches with two salmon answers, so
  "two last days" is a guard for later. Its one new find (a catch and release line on the Cowichan, chinook "Sep 1–Jul 14", closed from
  July 6) is not in this ticket: it goes to the owner first.

## Owner
- [x] 2026-12-25 — isbug-r81-twin-2: yes ("“until Oct 31, then closed”, the same words as on the trout rows.").
- [x] 2026-12-25 — isbug-r81-twin-3: yes ("“Coho: closed today. Opens Apr 1”.").
