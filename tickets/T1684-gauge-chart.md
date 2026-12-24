# T1684 — The gauge chart draws lows, gaps, the year and its scale as they are

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1684 | The gauge chart draws lows, gaps, the year and its scale as they are | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22 (proof of each: its page of findings). Dawson confirmed each one there on 2026-12-22 ("yes" to every row
below). He asked first, verbatim: "Can we confirm they are bugs like ask me with questions split into obvious bug to not obvious and the
seriousness and we can go through whether they are bugs?" / "Before fixing them".

## Fixed here
| hunt ref | what was wrong |
|---|---|
| thin-1 | A level below zero drew no line, or one that ran out of the picture. The axis goes below zero where the readings do |
| thin-3 | The Year chart drew the forecast from December 31, not from today, with lit forecast switches the rest of the year. The Year has no forecast and no switches (as T1206 says); its day marks stay |
| thin-4 | The Year flow chart had no numbers in its upper part: the log scale names its top |
| thin-5 | The arrow keys did not move the date on the week chart: a step goes to the next drawn reading, a daily mean included |
| thin-6 | Hours nobody measured were a straight line: past 3 hours or 4 usual steps the line stops, and starts again at the next reading |
| r2-web-7 | The chart could not be read by keyboard: the date bar's handle is always there, and takes the arrows |
| r2-web-2 | "72 h" could show 48: the first day comes from the daily means where the half-hours do not reach |
| r3-words-4 | "9 in 10 years" was the 10th to 90th percentile shade: it is 8 in 10 |
| r2-fuzz-7 | A forecast of no water read "about 5% of today's flow": under 2.5% it says "almost none of today's flow", and the short form "under 0.1x" |

## Owner
- [x] 2026-12-22 — Are these bugs? → "yes" to each, on the findings page (2026-12-22)
