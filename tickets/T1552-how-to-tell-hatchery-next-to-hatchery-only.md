# T1552 — "How to tell hatchery" sits next to the boxed "Hatchery only"

Status: IN REVIEW — owner: see ## Owner (look at the hatchery link beside its box on rc.3); merged #873

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1552 | The "How to tell hatchery ›" link moves from above the table to beside the boxed "Hatchery only" it explains | IN REVIEW | 6a686de78 | owner: look on rc.3 |

Source: owner 2026-12-13 ~02:50 UTC (rc.2, internal), verbatim: "also the "How to tell hatchery fish" text link should be next
to the boxed in "Hatchery Onlky" I think where it is now is a bit weird above the table".

Where: `ui-native/src/regs/GroupCard.tsx` (T479: "How to tell hatchery ›" under an origin line, its own press, T40), words
`core/src/regs/words.ts` `HOW_TELL`.

What to build: the link beside the "Hatchery only" box (same row; wraps under it when the row is too narrow, at text 1.3 and
320 px). The owner named the place, so the default is his; if "beside" does not fit at any width, show the options (beside /
right under the box) with pictures. Both engines (the regs card is shared; web and phone). Press target stays 44 px.

## Owner
- [ ] 2026-12-13 — T1552: no question asked (his rc.2 ask is built as said); he looks at it in the next build
