# T1873 — The fish list says every size rule of a fish

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1873 | The fish list says every size rule of a fish | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 34, `r34-fish-1` (2026-12-24). It is live. On 1,084 named waters or parts of waters the list said
"Arctic grayling, 2 a day, Only 1 over 45 cm." The book (Region 7B, p.64) says "2 (none under 30 cm and only 1 over 45 cm)".
The smallest size was shown only after a tap, so a person who keeps a 27 cm grayling breaks the rule.

## Why
T797 E5 put a stored limit on big fish under the name and took away "size limit" from that row. The lengths that must go
back are stored in another place (the row's own bands), and nothing read them there.

## Built
- `others.ts` `sizeLines` reads both places. The lengths that must go back come first, then the limit on big fish.
- A row with only bands (Charlie Lake's walleye and pike, two kokanee waters) says them too, in the same words. Before, it
  said only "size limit".
- "size limit" stays on a row while it has a size that no sentence says.
- The website's water pages print these lines. Before, they printed none of them.
- Imperial units: "from 36 to 44 cm" is read as a range, "(14.2–17.3 in)".

| water | before | now |
|---|---|---|
| Charlie Lake, Arctic grayling | Only 1 over 45 cm. | 30 cm or longer. Only 1 over 45 cm. |
| Charlie Lake, walleye | size limit | Only 1 over 70 cm. |
| Tagish Lake, Arctic grayling | Only 1 over 44 cm. | None from 36 to 44 cm. Only 1 over 44 cm. |
| Tagish Lake, northern pike | Only 1 over 100 cm. | None from 70 to 100 cm. Only 1 over 100 cm. |

## Proof
`others.test.ts`, `units.test.ts`; `t1407.release.test.ts` on release r-82fc4a03690c (Charlie Lake and Tagish Lake, whole rows).

## Owner
- [x] 2026-12-24 — "The list shows every size rule of the fish." Say all of it under the name of the fish: "30 cm or longer. Only 1
  over 45 cm." And where a size in the middle is not allowed: "None from 36 to 44 cm. Only 1 over 44 cm." → "yes", on the
  findings page (`isbug-r34-fish-1`)
