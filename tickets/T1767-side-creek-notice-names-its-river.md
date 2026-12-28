# T1767 — A closure notice on a side creek names its river

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1767 | A closure notice on a side creek names its river | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-24 (r39-lists-2).

| what was wrong | fix |
|---|---|
| an in-season notice for a river "including tributaries" also shows on its side creeks, but only in the Province's words, so a reader cannot tell which river it is about | a line above the Province's words: "Salmon River and its tributaries". The Province's own words do not change |

## Owner

- [x] 2026-12-24 — Is this a bug, with the new line "Salmon River and its tributaries" above the Province's words? Yes on the All findings page, with no note.

## Notes

- No line on the river's own page, or for a notice that does not say "including tributaries".
- The name is the one in the Province's list, with its stretch in brackets when it gives one: "Lodgepole Creek (upstream of falls) and its
  tributaries".
- An unnamed creek's page always gets the line (T1782 shows it the river's notice).
- The Sources sheet still quotes only the Province's words.

## Test on the Mac

None before the merge. In the release pass: open a side creek of the Salmon River while such a notice is in the feed.
