# T1554 — A card's stuck header stands apart from the content scrolling under it

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1554 | The stuck (sticky) header of a card gets a slightly different shade from the scrolling content, so it reads as fixed | OPEN | PR feat/T1554-T1558-sticky-header | options A-D built behind `?hdr=` / EXPO_PUBLIC_HEADER_LOOK (A ships meanwhile); owner picks, then delete the switch (`regs/headerLook.ts`) |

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
