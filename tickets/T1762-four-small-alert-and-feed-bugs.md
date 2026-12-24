# T1762 — Four small bugs: the bell, long reports, a wrong phone clock, a half-loaded page

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1762 | Four small bugs: the bell, long reports, a wrong phone clock, a half-loaded page | IN PROGRESS | — | the pull request; the feeds worker is deployed with the release |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22 (rounds 11 and 12).

| hunt ref | what was wrong | fix |
|---|---|---|
| r11-people-1 | a closure posted more than 30 days before the bell could list it left the bell after one day | its 30 days count from the day this phone listed it; the day printed on the row stays the Province's |
| r11-gaps-3 | a long report in Chinese or Punjabi, with a full list of errors, was refused as too large | the server takes 32 KB, not 16 KB; the form's own limits stay |
| r12-fail-2 | after the phone's clock was ahead and put right, the open app stopped checking for closures for as long as it had been ahead | a last check later than now counts as never checked, and no check is planned further off than its interval |
| r12-fail-1 | a half-loaded copy of the Province's page could take closures off the list | a page without its end is refused; a region that had notices and now has no table is believed only at the third reading in a row, as a page that lost most of its rows is |

## Owner

- [x] 2026-12-23 — Are these four bugs? Yes to each on the All findings page, with no note.

## Notes

- On the live page (read 2026-12-23) every region keeps its table when it has no notices, so a region whose last notice ends is
  still taken at once. While a region's table is missing the last good list stands, new notices of other regions wait
  too, and the owner is mailed that the run failed.
- The page is told by region, not by heading, so a heading worded anew is not a missing region.
- The gauge files and the run timing had the same clock fault and are mended too. The map guard and the push registration
  also compare with a saved time; they were not part of the bug and are left.
- While only a region is missing, the count is kept by which regions, so new notices elsewhere do not start it again.
- No screen or word changes.

## Test on the Mac

None before the merge. The feeds worker must be deployed for the report limit and the half-page rule.
