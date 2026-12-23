# T1749 — Saved satellite of a big lake holds its middle

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1749 | Saved satellite of a big lake holds its middle | IN PROGRESS | — | the pull request, then a look on a phone |

Release: this release
Affects: mobile app

Source: Dawson asked on 2026-12-23, verbatim: "also need to allow offline download of lakes. + biffer", then "wait it already does i think".
It does (T1411): the whole lake and 400 m round its shore. The check found this fault.

- The bug: a lake's outline was its shore line, 400 m each side. The middle of a lake wider than about 800 m was outside it, so
  the Corridors layer drew the plain map there. Measured on staging's tiles: Cultus Lake missed 1.2 of 6.3 km², Harrison Lake 119.6 of
  226.7 km². Strips also crossed a lake where two map tiles meet.
- Now a lake's outline is the outer edge of that band and everything inside it, islands too (`corridorShape`, `filled`). A
  river's outline is as before.
- Measured again: no hole left in Cultus, Harrison, Kawkawa, Kootenay, Babine, Atlin and Williston, nor in 911 other lakes (16 had one). The
  download is the same size (one more tile pack on Atlin's Close-up): the engine already fetched the middle, the app hid it.
- A lake saved before this keeps its old outline until it is removed and saved again.

No new words, no new look.

## Owner
- [x] 2026-12-23 — "Fix the missing satellite in the middle of big lakes?" → he tapped "Yes, after 1.1.0", then wrote: "this should be in
  1.1.0" and "i missclicked" (2026-12-23)
