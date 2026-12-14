# T1563 — Licence/stamp line on every fish that needs one (steelhead, salmon, Shuswap trout), like White sturgeon

Status: IN PROGRESS — pick A built (not pushed: the Mac cannot reach GitHub); left (Claude): push, check, Pixel + iPhone proof; owner: two asks in ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1563 | Licence/stamp line on every fish that needs one (steelhead, salmon, Shuswap trout), like White sturgeon | IN PROGRESS | feat/T1563-stamp-lines | the main chat: review, `before_pr.sh --enqueue`, merge |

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


## Left (Claude)

Built (look A only; the `?stamps=` / stampsA-C switch, looks B/C, `stampDocsOf` and `stampProposal.ts` are gone): the real emit.
Trout rows: optional `TRow.stamps` (`trout/sheets.stamp_docs_for`, the stamps the fish sheet's Licence line says; absent where none,
trout stays 5). Salmon head: optional `StatusFrame.salmon_stamps` on the display frame (`stamps.stamp_salmon_group`, the licence
answer's SALMON document: "Only if you keep salmon (not kokanee)"; display stays 20). The app (core `troutOf`, `salmonStampsOf`)
says a stamp two rows share once, under the first (Shuswap Lake char: Dolly Varden + lake trout). Same component on web and phone.
Fixtures: `python -m pipeline.deliver.answers.model` (generated TS), `python -m pipeline.tools.mini_release --write`,
`scripts/trout-refresh.sh` (side release, trout fixture + vectors). Left: the main chat's gate (`before_pr.sh --enqueue`), review, merge.

## Owner

- [x] 2026-12-13 — which stamp-line look (dialog, web picture A-D): "A Sub-line on each row (Rec.)" (sturgeon sub-line under
  each stamp row and under the Salmon head; a stamp shared by two rows said once)
- [ ] 2026-12-13 — salmon stamp line on a Salmon card that is closed / release only today (W69 review): A hide it where DFO
  lets no salmon be kept that day (Rec.; the line says "only if you keep salmon") / B show it always (built). Default: B.
- [ ] 2026-12-13 — one fish split over two boxes (Vedder: hatchery steelhead in Keep, wild steelhead in Release): A say the
  steelhead stamp under each box's row (Rec.; it applies "even to release them") / B once per table, under the first
  row (built). Default: B.
