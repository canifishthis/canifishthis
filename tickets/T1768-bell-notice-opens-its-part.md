# T1768 — A notice pressed in the bell opens the page that has it, also when it covers several parts

Status: IN PROGRESS — the pull request below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1768 | A notice pressed in the bell opens the page that has it, also when it covers several parts | IN PROGRESS | — | the pull request |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-24 (r55-screens-2). It changes one row of T1698 (r7-entry-2).

| what was wrong | fix |
|---|---|
| a notice that covers several parts of one river, pressed in the bell, opened the river's Map at its lowest part, and the notice was not there (three Fraser steelhead notices and one on the Duncan River that day) | the Rules page of the first part the notice covers opens, where the notice is written out in full |

## Owner

- [x] 2026-12-24 — Is this a bug, with the fix "Open the Rules page of the first part of the river that the notice is about"? Yes on the All findings page, with no note.

## Notes

- "First" is the lowest part on the river. A tidal piece is skipped unless the notice covers nothing else: it is no listed part (T278).
- A notice on the whole river still opens the river as any open does; every part's page has it.

## Test on the Mac

None before the merge. In the release pass: press a Fraser River steelhead notice in the bell; its full words are on the page that opens.
