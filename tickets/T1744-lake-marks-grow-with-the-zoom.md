# T1744 — The marks on a lake's small Facts map grow with the zoom

Status: IN PROGRESS — his pick is built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1744 | The marks on a lake's small Facts map grow with the zoom | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

## What is wrong
The boat launch, dock and camp marks on the small Facts map are 52 px at every zoom. On a long lake seen from far out (Kootenay Lake) they
cover the lake. They got that size on 2026-12-11, because one size of 26 px was "very small still" (T1536).

## Options shown (the findings page, q-words-39)
- A (built here): the marks grow with the zoom, about 23 px far out to 42 px close in.
- B: one middle size, 34 px.
- C: one small size, 26 px.
- Today: 52 px.

## Not checked
A phone. Both apps read the same size from one place.

## Owner
- [x] 2026-12-22 — How big should the boat, anchor and tent marks be on the Facts map? He wrote on the picture of Kootenay Lake: "icons are huge? ???"
  He picked A on the findings page (q-words-39, 2026-12-22): "They grow as you zoom in".
