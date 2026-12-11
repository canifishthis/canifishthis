# T1511 (3 of 3) — How should the two range shades look in the key?

Picture: `/private/tmp/claude-502/s/357184303916/scratchpad/proposals/p3/T1511-range-q.png` (real Coquitlam River gauge chart, web 390, light and dark; the key under the chart).

Now: the key has two squares, "normal range" (the middle half of past years) and "10th–90th" (the wider band). They are two very light greys, almost the same, in the key and in the chart. "10th–90th" is also a hard word.

Which look do you want?

- A (Recommended) — Stronger fills. The inner range is about twice as dark as the outer one, in the chart and in the key, light and dark. Words stay.
- B — Stronger fills and edges. As A, and the outer range has a dashed edge, the inner a solid edge, in the chart and the key. The two can be told apart without colour. A little busier.
- C — Plain words. Stronger fills, and the key says "half of years" and "9 in 10 years" instead of "normal range" and "10th–90th". The words are plainer for readers of English as a second language; "normal range" is the same name the rest of the app uses, so this one would need changing there too.

Why A: the smallest change that fixes the problem; B and C can be added on top later.

Built in the app behind `?p=t1511s:a|b|c` (web dev build); the strengths and words are in core `CHART_LOOK_WORDS`. Not verified: colour-blind simulation of the two fills (they differ in lightness, not hue); phone engines (web only).
