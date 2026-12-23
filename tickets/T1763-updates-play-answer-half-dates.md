# T1763 — A full phone's update, small files kept, Play's no, and half-read notice dates

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1763 | A full phone's update, small files kept, Play's no, and half-read notice dates | IN PROGRESS | — | the pull request; the feeds worker is deployed with the release |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22 and 23, and the crash reports.

| ref | what was wrong | fix |
|---|---|---|
| r17-update-1 | an update that does not fit on the phone said "The download could not be read" | More and the bell say the sentence the first install has: "Not enough free space: the download needs about … Free up some space and try again." |
| r17-update-2 | an update stopped part way lost its finished small files at the next start, and got them again (up to 16 MB) | the start's clean-up keeps what the newest update names, and deletes nothing when there is no signal |
| live-4 | Google Play's normal "not on this phone" answers came to us as faults | the two answers (-10, the app did not come from Play; -6, no install allowed now) are not reported; the screen shows nothing, as before |
| r2-dfo-6 | a notice whose end date cannot be read stayed in force after its end, and nobody was told | the owner gets an email with the row, the part that cannot be read, and how the app shows it |

## Owner

- [x] 2026-12-23 — Are these four bugs? Yes to each on the All findings page, with no note (r2-dfo-6 was "not sure" on 2026-12-22).

## Notes

- A phone that fills up during the download still says "The download could not be read" until the app tries again (from 30
  seconds, while it is open). The new try measures the space first, and then says the right sentence.
- The files kept from a stopped update count as room already used, so the next try does not ask for that space again.
- "until further notice" is a printed open end, and a row the owner dated by hand is settled: neither sends the email.
- No new words on a screen.

## Test on the Mac

None before the merge. A full phone and a stopped map update are for the release pass: see the pull request.
