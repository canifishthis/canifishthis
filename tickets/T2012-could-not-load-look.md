# T2012 — One clear box for "could not load"

Status: IN PROGRESS — look A picked and built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2012 | One clear box for "could not load" | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the owner's note on the findings page, `isbug-r89-joined-5`.

## Before
A lost part of a page said so in small red words, with "Try again" as a link far under them. Red words under a river's name can be read as "Closed".

## The question (findings page, with pictures from the web app)
- A (suggested, built): a grey box, the warning mark, bold black words, "Try again" as a real button at the right.
- B: the same in amber, with the button under the words.
- C: one thin grey line with "Try again" at the right.
- Also asked: "The app could not load the salmon rules" in place of "The app could not load Salmon rules".

## Built (A)
- `ErrorState` draws the box wherever there is a "Try again": regulations, salmon, facts, runs, gauges, stream, depth, a screen part that did not come.
  Access information uses it too, in place of its own row.
- With little room the button goes under the words.
- "The app could not load the salmon rules". The same name stands in two more lines, so they read "The app is still loading the salmon rules (slow
  connection)" and "The app cannot show the salmon rules offline".
- Unchanged: a line with nothing to ask for again (a photo not saved, bad coordinates) stays red words; a whole page that failed stays centred.

## Owner
- [x] 2026-12-25 — isbug-r89-joined-5: yes. Note: "Make the it didn't load look better too"
- [x] 2026-12-25 — q-words-135: a, "A grey box with a button", which also takes the new words of the salmon line. No note.
