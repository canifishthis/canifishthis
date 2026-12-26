# T1978 — The paper licence line on creeks where only small trout may be kept

Status: IN PROGRESS — built on the data branch, waits for the Mac's data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1978 | The paper licence line on creeks where only small trout may be kept | IN PROGRESS | — | the Mac's data build |

Release: this release
Affects: data

Source: findings page, `isbug-rules-steelhead-2`, found with T1974.

## The bug
Shamrock, Kilgard and Marshall Creeks keep "Trout/char 20-30 cm" (book p.24), and Buckley Creek "rainbow trout daily quota = 1 (none over 50 cm)". A steelhead is over 50 cm
(p.80), so nobody may keep one, and the Keep tab says "Steelhead: Release". The Licence tab still said "Keep an adult chinook or hatchery
steelhead? Carry your paper licence".

## Built (`display/builders.py`)
- `_no_length_kept`: where the sizes that speak release every length of the fish together, a quota beside them keeps none. The rows decide it
  the same way (decision F16).

## Checked
- A test in `test_answers_ur6.py`.
- Run on the stored verdicts of staging release r-82fc4a03690c, and every line held against the page's own answer for the fish: all 7,008 agree now.
  Before, these four did not.
- Not checked: the real build, a second reviewer.

## Owner
- [x] 2026-12-25 — isbug-rules-steelhead-2: yes. No new words; it comes with the data build.
