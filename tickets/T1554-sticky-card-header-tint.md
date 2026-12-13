# T1554 — A card's stuck header stands apart from the content scrolling under it

Status: IN REVIEW — owner: see ## Owner (check the whole stuck header shade and the park chip colour on rc.3); owner picked A 12-13; merged #867 #874

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1554 | The stuck (sticky) header of a card gets a slightly different shade from the scrolling content, so it reads as fixed | IN REVIEW | PR feat/T1554-T1558-sticky-header | owner: stuck header shade (whole header) and park chip colour, on rc.3 |

Source: owner 2026-12-13 ~03:10 UTC (rc.2, internal), verbatim: "should the stickied header on cards be slightly different colors
to the scrollable background?"

Claude's answer (recommended, A): yes, a little. A stuck header the same colour as what scrolls under it lets text slide under
text with nothing to say where the header ends. Use the palette's existing raised/surface shade (no new colour, `theme.ts`
tokens), plus a 1 px muted rule under it that shows only once content is scrolled under (at the top, nothing changes).

Options to build and shoot (web first, then phone), all with real cards (a water's Rules card scrolled):
- A: header in the surface shade + a rule under it once scrolled (recommended)
- B: header in the surface shade always, no rule
- C: same colour, only the rule once scrolled
- D: Today
Check light, dark, cvd and text 1.3; muted frame only (not a tappable look: T1372 D tier 2).

Round 2 (2026-12-13): the first options shaded only the water head and chips; the owner rejected them. Every look now
grounds the whole stuck block as one surface: back row, Rules/Conditions/Facts/Map strip, name, day, Keep/Gear/Methods/Licence
tabs and the land chips (`WaterFrame` + `RegsHeader` + `AccessNoticeBlock`). Picture: T1554-question-v2.png (web 1280 on top, phones under).

## Owner

- [x] 2026-12-13 — Header shade options A-D? → "This wasn't what I meant.... Only part of header got coloured... Try again" (2026-12-13)
- [x] 2026-12-13 — Whole-header shade, round 2: A tint always, B tint once scrolled + rule, C page ground + rule once scrolled, or D Today? → "Tony always also why does on Chilliwack lake the on in x whatever card not have the same color as the other land use ones....?!" (A, tint always; 2026-12-13)
- [ ] 2026-12-13 — Check on rc.3: scroll a water's Rules page; the WHOLE stuck header (back row, name, tabs, chips) wears the tint, and the park chip on Chilliwack Lake has the map's park colour.
