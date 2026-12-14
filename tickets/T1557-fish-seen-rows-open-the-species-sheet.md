# T1557 — A "Fish seen here" row opens that fish's Identification sheet, the Rules tab's own

Status: IN PROGRESS (wt-ios-proof-b) — left (Claude): the iPhone shot of a Rules-side fish row opening the sheet (web + Pixel proven); merged #875

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1557 | Facts tab: each "Fish seen here" row opens the fish's species sheet (Identification and Sources), the same SheetHost + page.sheet the Rules table opens | IN PROGRESS | 5deea03f0 | proof: iPhone Rules-side fish sheet |

Source: owner 2026-12-13 (rc.2, internal), verbatim: "the fish observaton rows in facts should open up each fishes
identification page (same page as in the rules table (must be same component and code to produce it)"

What is wrong: the Facts tab's "Fish seen here" list (`core/src/infoCard.ts` / `infoWords.ts`) shows names only; a press does
nothing. On the Rules tab a fish picture or row opens the species sheet through `regs/SheetHost.tsx` (`page.sheet(key)`, the one
`Sheet`, tabs Identification | Sources).

Want (owner rule: same component and same code): the row presses open THAT sheet, by the same `SheetKey` the Rules table uses,
drawn by the same `SheetHost` / `SheetBody` — no second species page, no copied body. A row whose fish has no species sheet (no
key the page can open) is not pressable and shows no chevron. Rows get the app's pressable row look (chevron ›) as other rows
that open a sheet.

Proof: phone 360 (n1_pixel_mapbox, n1_iphone_mapbox) and web 1280: Facts → a fish row → the sheet, beside the same fish opened
from Rules (pictures side by side must match); back/Done return to Facts; a test that the Facts row and the Rules row open the
same SheetKey.
