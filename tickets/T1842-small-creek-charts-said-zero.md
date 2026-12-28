# T1842 — A small creek's flow chart wrote 0 beside three lines

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1842 | A small creek's flow chart wrote 0 beside three lines | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt (r19-gauge-2), confirmed by the owner on the findings page.

## What was wrong
On small creeks the Year flow chart wrote 0, 0, 0, 0.01, 0.01, 0.02, 0.05 beside its lines (Twain Creek Tributary, Clark Creek). They stand
at 0.0005, 0.001, 0.002, 0.005 and so on. T1684 left 7 gauges like that.

## What changes
A value under 0.01 is written with the one figure it has (`fmt`, ui `hydrograph.ts`): 0.0005, 0.001, 0.002, 0.005. A straight scale never steps finer than
0.01 (T1043), so nothing changes there.

## Owner
- [x] 2026-12-23 — Is it a bug that these charts write the same number beside different lines? (r19-gauge-2) yes
