# T1558 — The place chips' expand chevron sits at the end of the chip row, not on a line of its own

Status: IN REVIEW — owner: see ## Owner (check the chip row chevron on rc.3); Pixel pictures at text 1.0 and 1.3 are in the ticket; merged #870 #874

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1558 | Phone Rules header: the chips' expand chevron joins the chip row (no extra line) | IN REVIEW | PR feat/T1554-T1558-sticky-header | owner: chip row chevron on the chips' line, on rc.3 |

Source: owner 2026-12-13 (rc.2, internal, Pixel, Chilliwack Lake Rules tab; screenshot with the chevron circled and an arrow to the
end of the chip row), verbatim: "Extra line for the expand button wasting space. Also this feels still hard to tell header vs
scrollable text."

What is wrong: with two chips ("Crosses private land", "In Sx̱ótsaqel / Chilliwack Lake Park") the row is full at 360, so the
chevron wraps to a line of its own under them (about 40 px of the sticky header spent on one small mark). On web 1280 the chevron
already sits right after the chips.

Want: the chevron stays on the chips' line: the chips row shrinks (the last chip truncates with "…" or the row scrolls) and the
chevron is pinned at the row's right end; it never takes a line of its own. Code: the chip row in `regs/RegsScreen.tsx` /
`WaterScreen.tsx` (`AccessNoticeBlock.tsx` for the expanded part). Tap target stays 44 px.

The second half of the quote ("hard to tell header vs scrollable text") belongs to T1554 (sticky header shade): this screenshot is
its second report; the header there ends at the rule under the chip row and the in-season banner scrolls under it with no change.

Proof: phone 360 at text 1.0 and 1.3, one chip and two long chips, light / dark; web unchanged.

## Owner

- [ ] 2026-12-13 — Check on rc.3: on a water's Rules page the chips' chevron sits on the chips' line, not on a line of its own.
