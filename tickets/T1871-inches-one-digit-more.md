# T1871 — Sizes in the rules say inches with one digit more: 80 cm (31.5 in)

Status: IN PROGRESS — built; Dawson sees the list of sizes before it goes in

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1871 | Inches with one digit more | IN PROGRESS | — | Dawson looks at the list, then the Mac's data build |

Release: this release
Affects: data

Source: findings page, `q-words-70`. Whole inches told a person that a fish of 31 in passes an 80 cm minimum. It is 78.7 cm, 1.3 cm too short.
Now every size says tenths of an inch (`common.inch_words`), as the app's Settings write them (T1458). "33 cm (13 in)" has no digit after the
point, because it is 13.0. The book's centimetres stay first and do not change. The numbers in a kind's `sizes.in` stay whole: no screen
prints them.

## Every size in the rules (counted in release r-82fc4a03690c)
| cm | before | now | | cm | before | now |
|---|---|---|---|---|---|---|
| 20 | 8 in | 7.9 in | | 50 | 20 in | 19.7 in |
| 25 | 10 in | 9.8 in | | 60 | 24 in | 23.6 in |
| 30 | 12 in | 11.8 in | | 70 | 28 in | 27.6 in |
| 33 | 13 in | 13 in | | 75 | 30 in | 29.5 in |
| 35 | 14 in | 13.8 in | | 80 | 31 in | 31.5 in |
| 36 | 14 in | 14.2 in | | 90 | 35 in | 35.4 in |
| 40 | 16 in | 15.7 in | | 100 | 39 in | 39.4 in |
| 44 | 17 in | 17.3 in | | 45 | 18 in | 17.7 in |

Three ranges: 20–30 cm (7.9–11.8 in), 25–33 cm (9.8–13 in), 30–50 cm (11.8–19.7 in). Every figure is right to 1.3 mm.

## On the Mac
After the build run `scripts/trout-refresh.sh`: the app's trout fixture still holds whole inches. The reader of old releases takes both
(`trout.words._cm`), so `answers_diff` works; from this ticket its diff must show only these
figures. The branch also holds T1759 and T1870: their tickets list what else moves.

## Owner
- [x] 2026-12-24 — What should the inches in the rules say? → "a: One digit more: “80 cm (31.5 in)”" (`q-words-70`). The card promised: "You see
  the list first."
- [ ] 2026-12-24 — Is this list of sizes fine? (`q-words-75`)
