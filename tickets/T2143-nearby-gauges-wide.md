# T2143 — Nearby gauges for many more streams

Status: IN PROGRESS — built, in its pull request; the data build of rc 4 and a look on a phone are left

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2143 | Nearby gauges for many more streams | IN PROGRESS | — | the data build of rc 4, a look on a phone, merge |

Release: this release
Affects: both apps

Changes the flow answer in both apps. Source: the card `q-donors-1` and the bug hunt's `hunt2-gauge-size`.

## Owner
- [x] 2026-12-28 — (the day the answer was read, not given) how wide, with "Wide" as up to 8 nearby gauges: he picked "Wide". His note on the audit of the method: "We want a really good mix of
  accuracy and breadth. We want as many streams as possible with results but still having accuracy".
- [x] 2026-12-29 — it goes into 1.1.0 ("Move new gauge donor system to 1.1.0"), with rc 4 ("Rc4 is good").
- [x] 2026-12-29 — the words on a river without a gauge (card `ui-next-wide`): he picked A, one line under the colour bar: "This river has no gauge.
  The app uses nearby rivers."

## What changes
- A stream without a gauge takes up to 8 nearby gauges. Gauges on the same river come first, and a river of like size counts more.
- By the estimate on the card, streams with a flow answer go from about 3,300 to about 11,000.

## The test against the past (Mac, 2026-12-29)
Real gauges were left out one at a time and guessed from the others (HYDAT's daily flows; settings picked on even years, scored on odd ones).
2,051 matched gauges, 539 with 10 years or more, 398 scored, 321,292 days.

| | right group (low, normal, high) | weakest tenth of streams | middle miss | nine in ten within | off by two groups |
|---|---|---|---|---|---|
| gauges on other rivers only | 71.9 % | 64.1 % | 9.3 points | 29.3 points | 0.4 % |
| the same river too | 72.4 % | 63.5 % | 8.9 points | | |
| always "normal" | 48.7 % | | | | |

Best setting: within 200 km, a gauge counts about a third at 25 km, and about a third at 10 times the size. It meets the bar (about 70 % and 63 %).
**Not covered:** how many streams get an answer (the data build says it), and small creeks no gauge ever stood on: gauges stand on bigger water, so
the guess there may be worse. A day ahead was not tested.

**Far from any gauge** (the Mac, 2026-12-29, 539 gauges; "always normal" 48.7 %): with every gauge nearer than 50 km hidden 68.5 % right, 100 km 64.2 %,
150 km 61.5 %; off by two groups 1 % or less. In rc 4's trial 7.8 % of the sections with a list have their nearest gauge over 100 km away.
The reach stays 200 km: a guess from there is still far better than "always normal".

**The file.** rc 4's first trial made it 243,647 bytes, over its limit of 220,000. Packed better it is 170,359, with every list and share the same:
the much-bigger flags are worked out by the app from the ratio in the file, lists are named by last use, and a size is kept to 5 % (it was 2 %).
So the "N times" of a gauge of another size is up to 2.5 % off, and the much-smaller-stream line changes on about 2 % of the sections, all near 50 times.
The percentile, and which gauges answer, do not change.

## How it works
- `pipeline/gauges/consume/nearby.py` (its docstring has the rules) picks the gauges; the release file `flow-near` carries them; older apps skip it.
- **Who gets it:** named streams with no gauge panel, or whose panel has no gauge of a like size (within 10 times) and none on their own water. That
  mends Louis Creek, the Pitt and the Klinaklini (`hunt2-gauge-size`). Every other river keeps its panel. Creeks without a name get none.
- **Flow, today only.** Level stays as it was. A day ahead and Change are refused with the words the app has for it.
- **Below a big dam** (10 m or more, until its land is under a fifth of the river's) other rivers say nothing. The Kootenay below Libby Dam too.
- A gauge HYDAT calls "regulated" with no big dam above it speaks for its own river only, and only where that is within 10 times its size. The test
  had no regulated gauges in it. The page goes on calling such a gauge dam-controlled.
- The line "This river has no gauge. ..." shows only where no gauge stands on the water, on the river a side channel follows, or
  on a lake of the same river.
- The unfit gauge a list replaces answers Level only when Level is asked. It no longer takes over when no gauge has a flow,
  and the gauge box no longer opens on it: below a big dam the box opens on no gauge.
- Where the river has a gauge that does not fit, the line is "No gauge here fits this part of the river. The app uses nearby rivers.", not
  where a gauge of its own river is in the list, silent or not: that one fits. The help says "Nearby gauges give this estimate. Closer gauges, on rivers of about this size,
  count more." (Both his, 2026-12-29: "Both texts".)
- A river may hold more than one watershed code: a gauge on the same water counts as the river's own whatever its code.
- A gauge's own page lists the waters matched to it, not the creeks that borrow from it as a nearby gauge.

## Left
1. The Mac: the data build of rc 4, then `after-1-1-0/mac-list-rc4.md` in the project's files (the build's two lines, the size of the file, four rivers).

## Acceptance
- [x] The test's numbers stand here.
- [x] A river with a gauge of its own answers as before (`flowNear.test.ts`, `nearby.test.ts`).
- [ ] The data build says how many streams have an answer.
