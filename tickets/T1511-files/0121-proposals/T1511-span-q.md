# T1511 (2 of 3) — What should the "72 h" button say?

Picture: `/private/tmp/claude-502/s/357184303916/scratchpad/proposals/p3/T1511-span-q.png` (real Coquitlam River gauge chart, web 390).

Now: the span button says "72 h" (spoken: "Last 72 hours"). But the chart shows 9 Dec to 20 Dec: the last 3 days of readings plus up to 10 days of forecast. So the button is not true.

What should the button say?

- A (Recommended) — "72 h + forecast". Says both parts. When no forecast is drawn (a gauge with none) it says plain "72 h". Spoken: "Last 72 hours and the forecast". It is wider, but still one line.
- B — "Recent". No number that can be wrong, and short. It says less: the reader does not learn that 72 hours is the measured part.
- C — "3 d + forecast". Days instead of hours, with the forecast. Short, but "d" is a very small word for readers of English as a second language.

Why A: the button tells the truth in numbers the reader can check on the date axis.

Built in the app behind `?p=t1511l:a|b|c` (web dev build); the words are in core `CHART_LOOK_WORDS.span72`. Not verified: a gauge with no forecast (the plain words are in code, not shown); very narrow phones (the wider button may wrap at 320 px).
