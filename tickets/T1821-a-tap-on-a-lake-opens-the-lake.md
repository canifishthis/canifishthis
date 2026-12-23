# T1821 — A tap on a lake opens a creek beside it

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1821 | A tap on a lake opens a creek beside it | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt r12-taps-1, 2026-12-22. On the live website (1.0.0) too.

## What was wrong
A tap asks for the waters within 12 px of the finger, and a stream in that box always won over a lake. At the zoom the app opens on, the
middle of one named lake in four opened another water, with that water's rules: Green Lake at Whistler is closed until April 1, and a tap
on its middle opened Fitzsimmons Creek, open.

## What changed
`pickSection`: with a stream and a lake in the box, the nearer one wins (told apart up to 6 px from the finger). Both are asked at 2 px, then 6 px, then 12 px; at the same
distance the stream wins, so a creek still opens over a lake when the finger is on its line. A marsh (wetland) still yields to any stream
in the box, as before: creeks run through marshes.

## Owner
- [x] 2026-12-22 — Which one should a tap on a lake open? (findings page, isbug-r12-taps-1). "yes", to "The lake :: A creek opens only when
  the finger is right on its line."
