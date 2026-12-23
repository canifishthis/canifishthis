# T1781 — A fish's sheet never says "Keep" on a day DFO closes the water to all fishing

Status: IN PROGRESS — the pull request below, after PR 1164

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1781 | A fish's sheet never says "Keep" on a day DFO closes the water to all fishing | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22 (r8-serious-1). Owner 2026-12-22: "not sure", verbatim: "Dfo closure only means salmon I think unless you
look into it and tell me otherwise?" We looked: the closures here are the ones DFO words as a "Finfish closure", and we suggested yes, it
is a bug. He then wrote: "Okay to your decisions on the 2 things I was unsure of".

## What was wrong
On September 10 the Rules tab of the upper Stamp says Closed: DFO closes it to all fishing. On the Facts tab of the same page,
Rainbow trout, then Sources, said "Keep · counts toward the 2", "Here, today". Same on the Tahltan and Little Tahltan (Jul 1–Aug 31).

## What changes
On such a day a fish opened from Facts shows what it looks like, with no Sources tab. A salmon keeps its Sources tab, which is DFO's own
answer. A DFO closure for salmon alone changes nothing: trout keep their answer. (T1784, after this: on Facts no fish shows an answer.)
