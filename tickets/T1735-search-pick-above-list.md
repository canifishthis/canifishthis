# T1735 — A place picked in search is framed above the list

Status: IN PROGRESS — merged, in v1.1.0-rc.2; closes when 1.1.0 is out

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1735 | A place picked in search is framed above the list | IN PROGRESS — merged, in v1.1.0-rc.2 | 5202e8531 | one phone check in the release pass |

Release: this release
Affects: both apps

Source: r8-stories-2 of the bug hunt of 2026-12-22. Dawson said yes on the All findings page (2026-12-22, no note).

- The bug: on a phone screen the map framed a picked place in the middle of its whole height, while the results list covers its lower half.
  Parksville's pin stood on the list's edge and the Cowichan River was mostly under it.
- Now the map is told what search covers (`fit.cover`: the field's height and the list's share of the rest), frames the pick in the part left
  clear, and measures the river against that part (`uncovered`), on the web and in the phone app.
- A share and not a height, so a map that changes size (the keyboard going down) is framed right again.
- Wide windows are as before: the list is a panel at the side there.

Checked in the web app at 390 x 844 on staging data: Parksville, Cowichan River, Chilliwack River.
No new words.
