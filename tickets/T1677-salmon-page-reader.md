# T1677 — The reader of DFO's salmon pages: words it dropped, misread or put on the wrong water

Status: IN PROGRESS — built; waits for its PR and one staging run of the feeds worker

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1677 | Salmon page reader: dropped words, wrong places | IN PROGRESS | — | the PR, a staging run of the feeds worker, the next data build |

Release: next release
Affects: both apps

Source: the bug hunt of 2026-12-22 (`isbug.json` on the findings page). Dawson answered yes to each ref below. The reader is
written twice, for the data build (`pipeline/regs/dfo_salmon/`) and for the live salmon feed (`app/workers/feeds/src/dfo/`); both
changed together, and the shared vectors hold them to one reading.

**Nothing changes today.** Every row of the 62 saved DFO pages (2017 to 2026) reads the same before and after. Each fix is for
words DFO has not printed yet, or went back on.

| ref | what was wrong | now |
|---|---|---|
| dfo-1 | a reworded row was put on any place of that water whose words were half alike, and could open a closed part | it opens a fish only where the words are almost the same (0.87 or more, and no number or opposite word swapped: "Highway #37" for "Highway #16", "upper" for "lower"; a new distance is the same place, as T759 ruled). Else what it closes is closed, and what it would open reads "check DFO"; the banner and the email stay. A place on the other side of the bridge is never taken |
| dfo-7 | two sides of one bridge scored the same and file order chose; the loser's rule was dropped | the closer words win, then a place in use; the second place is tried when the first is taken and its words are almost the same |
| dfo-2 | the Thompson's three closed areas left the feed when DFO printed the list as "…, except:" | the list is known from the water's other stored wording |
| dfo-3 | Pinkut Creek's closed mouth could come back with no place in the release and nobody told | told, with the banner on Babine Lake |
| dfo-4 | Region 7's daylight, 30 cm and 100 m rules were lost when printed after "In addition:" | read |
| r2-dfo-1 | a bullet in a limits, dates, fish or water cell was thrown away | it is part of the cell's words, so new words are told and shown |
| r2-dfo-3 | "Effective Aug 5" was the one day August 5 | a closure runs on with no end; an opening reads "check DFO", because its end is not printed |
| r2-dfo-4 | "only 2 over 50 cm, none over 80 cm" kept only the first limit | every size limit is kept; two counts for one length show DFO's words and no number |
| r2-dfo-7 | text, a caption or a second table under the salmon table was never seen | the owner is told, as for the text above the table |
| r2-dfo-8 | "4 per day. No fishing for chinook" in an "All" row closed all five fish | the row reads "check DFO"; which fish keep the limit is not guessed. A ban on all the row's fish, or a closed water beside it, still closes |
| tests-1 | "Jaun 1 to Mar 15" was read as June 1, though it could be January | a misspelt month one slip from two months is not read: the row says "check DFO", and the email on changed rows shows it (that email was there already). "Spet" and "Aprl" still read |
| worker-6 | "Region 8 could not be read" went away when the next load failed | it stays until the page is read |

How close is close enough (dfo-1): in the saved pages, replayed in date order with only the words known by then, the guesses at
0.87 or more were all the same place in other words. Below that, both kinds are mixed: Stave River at 0.84 and Alouette River at
0.77 were a neighbour stretch.

## Second review (2026-12-22)
A first version worked out which fish kept the limit, and ran an opening to March 31. The reviewer showed cells that then
opened a closed fish ("No fishing for chinook, coho and steelhead", "2 pink per day. No fishing for chinook", an opening beside
a later closure). Both now read "check DFO". Those cells are cases in `dfo-rows.json`. The reworked part was not reviewed again.

## Left as it is
- r3-year-2 (dates from a one-year notice come back next year) needs new words in the app: a question on the findings page.
- The banner on a guessed place still says "The app applies it where the earlier wording was". For a guess that opens nothing
  that is half true. New words need Dawson's yes.
- "4 per day. No fishing for eulachon" in an "All" row still reads as a eulachon line only. DFO has never printed it.
- The typed file's number stays 4: no stored row types differently, so no file has to be made again.

## On the Mac
- One staging run of the feeds worker (`feeds.sh`, staging): the run reports no change of text or header, no new issue, and the
  same answers as the run before it.
- The next data build picks up the same reading; no build is needed for this alone.

## Owner
- [x] 2026-12-22 — Are these bugs? → yes to each on the findings page (2026-12-22)
- [x] 2026-12-22 — dfo-1, how close is close enough → yes to "Let a guess open salmon only when the words are almost the same. If
  not, keep the warning and wait for you." (2026-12-22). The number, 0.87, is ours.
