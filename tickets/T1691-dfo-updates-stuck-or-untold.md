# T1691 — DFO salmon updates: a stuck page, and changes nobody was told of

Status: IN PROGRESS — the pull request below; then a feeds worker deploy

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1691 | DFO salmon updates: a stuck page, and changes nobody was told of | IN PROGRESS | — | the pull request, then the owner's feeds worker deploy |

Release: next release
Affects: both apps, data

Source: the bug hunt of 2026-12-22. Dawson answered yes ("this is a bug") to each on the All findings page, 2026-12-22, with no note.

| hunt ref | what was wrong | fix |
|---|---|---|
| r5-worker-5 | one DFO page that stopped half way held every region's update | the time limit covers the page's text, so it is a failed try and is asked again |
| r5-worker-4 | phones were not told of a published change when a later save failed | the wake is decided from what was published |
| worker-4 | a DFO change was never told when storage failed in the same run | what the next run compares with is saved only once the notices are in the outbox |
| r6-twins-6 | a limit the feed could not read was told only in the ordinary email | an urgent email for each such row, with DFO's words |
