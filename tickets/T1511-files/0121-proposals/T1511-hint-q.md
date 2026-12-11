# T1511 (1 of 3) — How should the gauge chart's zoom hint look?

Picture: `/private/tmp/claude-502/s/357184303916/scratchpad/proposals/p3/T1511-hint-q.png` (real Coquitlam River gauge chart, web 390 and the top of the chart at 1280).

Now: over the chart, one line says how to zoom, between the unit and the three zoom buttons. It has no room, so it is cut: "Scroll to zoom. Point to r…". (Phone words: "Pinch to zoom. Tap or drag the bar to read values.") The reader never sees the whole hint.

Which way do you want the hint?

- A (Recommended) — Own line under the chart. The whole hint, in plain size, under the date axis. The + and − buttons stay as they are.
- B — Own line, no + − buttons. The whole hint under the chart, and the zoom buttons are gone: pinch (phone) or scroll (computer) does the work. The chart then has no buttons; people who cannot pinch lose a way to zoom.
- C — Short hint in the band. The hint is made short to fit where it is now: "Scroll to zoom" (phone: "Pinch to zoom"). Buttons stay. Says less: how to read a value is not said.

Why A: nothing is lost, nothing is cut, and the buttons stay for anyone who cannot pinch.

Built in the app behind `?p=t1511h:a|b|c` (web dev build); the short words are in core `CHART_LOOK_WORDS.hintShort`. Not verified: the phone engines (web only); the touch words ("Pinch to zoom...") are not shown in the picture, because the browser reports a mouse (the pointer words).
