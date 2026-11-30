# T1307 — Info Depth: charted and uncharted lakes look alike, and the colour goes before the chart shows
Status: OPEN — in the T1296 batch, lane M (the Info map); the card is T1328's chat

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1307 | Info Depth: charted and uncharted lakes look alike, and the colour goes before the chart shows | OPEN — in the T1296 batch (lane M) | — | after 0.10.0: reproduce, options with pictures to the owner, then build |
Owner 2026-11-29, his phone on staging (0.10.0, Info tab, Depth, Murtle Lake), release not named (filed with the day's others for the next release): "When zooming in the depth colors with legend are hard to tell apart has chart from not and the color disappears before chart is visible."
Seen in his screenshot, not yet reproduced by an agent: A. the key's two swatches "Depth lines" and "No depth lines" are close in colour, and on the dark map a charted lake and an uncharted one are hard to tell apart. B. zooming in, the lake's "has a chart" colour is dropped at a lower zoom than the one the depth bands start to draw at, so for a range of zooms a charted lake shows neither.
Work: 1. reproduce A and B in the three themes; name the two zooms in B. 2. B: one zoom hand-over, the colour stays until the bands draw (ties to T1301 B, the chart shown at every zoom on Info). 3. A: 2 to 4 colour options with pictures to the owner, colour-blind checked, all tokens.
Acceptance: at every zoom a charted lake shows either its "has a chart" colour or its bands, pinned by a test over the style's zoom ranges; the owner picked the two colours.
Depends: T1289, T1297; goes with T1301. Size: S. Owner: picks the colours. Default: n/a.
