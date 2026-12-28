# T1965 — A river that closes again lights the bell

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1965 | A river that closes again lights the bell | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-25 (r71-notice-1).

| what was wrong | fix |
|---|---|
| a notice that left the Province's page and came back with the same words kept its old row: read, with its old day, so the bell showed nothing and dropped it 30 days after the first day | it counts as new: not read, with its new day |

## Owner

- [x] 2026-12-25 — Is this a bug, with the fix "A notice that went away and comes back counts as new: not read, with its new day."? Yes on
  the All findings page, with no note.

## Notes

- Known in two ways: this phone read the page without the notice, or the feed first saw it again after this phone's last read.
- A notice that ended by its own dates and never left the page is still not news (T983). A feed written anew is not news.

## Test on the Mac

None.
