# T2007 — The selector on the maps looks like the tabs of the Conditions card

Status: IN PROGRESS — look A is built and waits for the owner's pick

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2007 | The selector on the maps looks like the tabs of the Conditions card | IN PROGRESS | — | the owner's pick; merge |

Release: this release
Affects: both apps

Source: Dawson's note on r85-ruled-3, All findings page, 2026-12-25: "Also the selector between runs / depth and similar on other pages I
think we could stulised better ".

## Owner
- [ ] 2026-12-25 — how the selector on the maps looks (Runs and Depth, Flow and Level, Game fish and Salmon): A, tabs as on the Conditions
  card (recommended, built); B, words with a line under; C, a grey bar with the chosen one in a black frame; D, as today. Pictures of all
  three maps, phone and computer: a card on the All findings page.

## What it does now (look A, a PROPOSAL)
- One part, `shell/FootTabs.tsx`, for Game fish | Salmon, Flow | Level | Temp | Change and Runs | Stocked | Depth. The same look as the tabs of
  the Conditions card (T1938, his "A: tabs, and the whole week in one row"): the chosen tab is white with the accent along its top.
- On a phone the Key and the tabs fill the bar from edge to edge, with no boxes and no shadows. The bar is 48 px high, 13 less than before, and
  the words are 15 px, not 13. An open Key has the accent along its top.
- On a computer the tabs are one card on the map beside the Key's button.
- One line at normal text from 320 px wide; at a larger text on a narrow phone the Key stands on a line of its own over the tabs.
- The words, the order and what a press does are as before. The day button on the Rules map keeps its strip (`CornerStrip`).

## Proof
- `tools/system-text-labels.test.ts` lays the bar out in Chrome at 320, 360 and 390 px, text 1x, 1.15x and 1.3x. `shell/FootLine.layout.test.ts`.
- Seen in Chrome: 360 x 740, 740 x 360 and 1280 x 760. Not on a phone.
