# T1867 — Under Level a gauge is compared by its level, not by its flow

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1867 | Under Level a gauge is compared by its level, not by its flow | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt, confirmed by the owner on the findings page on 2026-12-24 (r38-tabs-2).

## What was wrong
Under Level, Butler Creek said "Far lower than normal" and one box down "Far higher than normal ... (compared by flow)", for one gauge at one minute
(the Stikine at Telegraph Creek, 2026-12-24 09:40: 182 m3/s, 1.18 m). The upper box compares the level, the lower one the flow.

## What changes
The feed's index already holds a rank for each quantity. A reading now carries them (`Reading.ranks`), and the gauge's box says the one of the
quantity it shows. "(compared by flow)" stays only where the level has no rank of its own.

## Why the two differ (the owner's question)
- Not lag: both numbers come from one gauge at one minute.
- Most likely ice in past winters. At the Stikine the usual flow falls from mid November to late January (138 to 74 m3/s) while the usual level
  goes up (1.17 to 2.13 m): ice lifts the water while less water flows. The Tuya, McGregor and Salmon gauges show the same.
- Not proven for every gauge: the Tulameen's two lines do not show this, and its reason is not known.
- 27 gauges had the two ranks more than half apart in that day's feed.

## Owner
- [x] 2026-12-24 — Is this a bug, and may both boxes say the level under Level? Yes, on the findings page: "It is hard to say that is the reason?
  Couldn't it be a difference of flow and level with lag in river etc?"
- [x] 2026-12-24 — A line under the level where the two stand far apart? Findings page, q-words-88: A "The flow at this gauge is far higher than normal.
  In winter, ice can lift the water, so the level is hard to compare." B "... Choose Flow to see it." C no line. A, "Yes, and say why". Built: A, from half the scale
  apart (`LEVEL_APART`), the ice sentence from November to April.
