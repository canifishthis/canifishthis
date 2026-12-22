# T1687 — Cards, sheets and maps fit low windows, computers and large text

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1687 | Cards, sheets and maps fit low windows, computers and large text | IN PROGRESS | — | the pull request |

Release: next release
Affects: both apps

Source: the bug hunt of 2026-12-22 (proof of each: its page of findings). Dawson confirmed each one there on 2026-12-22 ("yes" to every row
below). He asked first, verbatim: "Can we confirm they are bugs like ask me with questions split into obvious bug to not obvious and the
seriousness and we can go through whether they are bugs?" / "Before fixing them".

## Fixed here
| hunt ref | what was wrong |
|---|---|
| web-use-4 | A link to a tidal part of the Fraser showed a map that said it failed. The map shows that one part |
| r3-diff-b-1, r3-diff-b-2 | On a computer "Other parts of this water have different rules" opened the list once only, and moved the card from Conditions to Rules. Each press opens the list, and the card stays |
| r3-diff-b-3 | The small Facts map was framed for the window, not the card: a long lake lost its ends |
| r3-diff-b-4 | The small maps on a computer have their + and − again: the window decides, not the card |
| r6-sheets-1 | A title of many lines pushed Done off a small screen: past a fifth of the screen it scrolls with the text, and Done stays |
| r6-sheets-7 | A boundary mark's card is never taller than its map: its title and × stay, its lists scroll |
| r6-sheets-8 | Gauge names in the list go on to a second line |
| web-use-10 | In a low window (under 480 px high) a water's Map tab keeps over half for the map, and the short card scrolls |
| r4-monkey-3 | In a low window the map's buttons stand side by side, beside the search field, which leaves them room |
| web-use-7 | Behind an open page the map's buttons take no focus on the web |
| r4-monkey-5 | With Imperial, a river's drainage area is in square miles ("sq mi", new); its heights are in metres and feet, as a lake's |
| r7-new-1 | On a computer the open Depth key grew over the map's buttons in a short window. It has a height limit and scrolls |
| r7-new-2 | At tablet width the small Layers button stood on the − button. It stands under + and − |
| r7-new-4 | On a small phone the "Out of date" bar covered the first line of the open key and Esri's credit. Both stay under the bar |
| r7-new-5 | + and − wore the map library's soft ring. They have the hard shadow of the buttons under them |

## Owner
- [x] 2026-12-22 — Are these bugs? → "yes" to each, on the findings page (2026-12-22)
  The four r7-new rows: "yes" to each, 2026-12-22.
