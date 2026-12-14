# T1563 — Licence/stamp line on every fish that needs one (steelhead, salmon, Shuswap trout), like White sturgeon

Status: OPEN — left (Claude): build options A-D in the app, shoot web 1280 + Pixel, ask the owner; then build his pick on web + phone

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1563 | Licence/stamp line on every fish that needs one (steelhead, salmon, Shuswap trout), like White sturgeon | OPEN | — | Claude: options built in the app and shot (AGENTS 34d), owner picks; then build on web MapLibre + phone Mapbox |

Source: owner 2026-12-13 (rc.3 batch B chat), verbatim: "Also can you do you think we should add license line to each fish type
that needs stamp (like how we have white sturgeon with it?)". After the pictures (below): "Yes and start it". This reopens T1551 Q2
(answered "B Not now" on 2026-12-13 ~00:25 MST) by his own word.

## What the app does today (shots 2026-12-13, origin/main c3d037c47)

Pictures: scratchpad of the batch B chat, `licence-rows/licence-{steelhead,salmon,shuswap,sturgeon}-{web,pixel}.png` and
`licence-{steelhead,salmon,shuswap}-web-licencetab.png` (not kept; re-shoot from the test bed).

- White sturgeon (Vedder, an "Other fish" row): "You need White Sturgeon Conservation Licence › only if you fish for white
  sturgeon, even to release them" — the T1551 C sub-line (`KeepBlocks.tsx` `o.stamps`).
- Steelhead (Vedder, Adams, Anderson): no line on the Keep tab. The row sits in the "Trout and char" table, which draws no stamps.
  Licence tab only: "Steelhead Conservation Surcharge Stamp / Only if you fish for steelhead, even to release them / $28.57 a year".
- Salmon (Vedder): no line on the Salmon group or its rows. Licence tab only: "Conservation Surcharge Stamp for salmon / Only if
  you keep salmon (not kokanee) / $17.14 a year".
- Shuswap rainbow trout (Shuswap Lake): no line on the trout row. Licence tab only: "Conservation Surcharge Stamp for Shuswap
  rainbow trout / Only if you keep rainbow trout over 50 cm / $11.43 a year" (also one for Shuswap Lake char).

Why: the release data carries `stamps` on the rows (52 steelhead rows, 1 Shuswap rainbow, 2 Shuswap char, 1 Kootenay Lake
rainbow, 2 sturgeon; `pipeline/deliver/answers/stamps.py` `row_stamps`), but only the Other-fish drawing reads them; the trout
table never does. The Salmon group has no stamp field at all (`group_stamps` / the Keep tab's Salmon fold is built outside
`stamps.py`), so salmon needs a pipeline change too. The words come from the licence answer (synopsis licences page); no new rule.

## Options to build (AGENTS 34d; same waters in each: Vedder steelhead + salmon, Shuswap Lake rainbow; Today included)

- A (recommended) — the sturgeon look everywhere: the same muted "You need <stamp ›> <when>" sub-line under the Steelhead /
  Shuswap rainbow row inside the trout table, and under the Salmon group's head.
- B — one line per group: under the trout table (and under the Salmon head) "You need <stamp ›> for <fish>", not per row.
- C — a short tag on the row ("Stamp ›", opens the Licence tab's item), the full sentence only on the Licence tab.
- D — Today (Licence tab only).

Rules: ui-change skill; both engines' screens (web + phone; regs view is shared); words in core `*_WORDS` with whole-string tests;
44 px hit target on the link; text scale 1.3 must not cut words.
