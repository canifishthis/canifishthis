# T1563 — Licence/stamp line on every fish that needs one (steelhead, salmon, Shuswap trout), like White sturgeon

Status: IN PROGRESS — pick A built, the salmon line only when keepable (owner 12-14); left (Claude): check, PR, Pixel + iPhone proof, enqueue

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1563 | Licence/stamp line on every fish that needs one (steelhead, salmon, Shuswap trout), like White sturgeon | IN PROGRESS | feat/T1563-stamp-lines | check, PR, Pixel + iPhone proof, enqueue |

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
- [x] 2026-12-13 — salmon stamp line on a Salmon card that is closed / release only today (W69 review; dialog 2026-12-14 with
  the web picture Vedder Jan 15, Salmon CLOSED TODAY + the line): A only on days some salmon may be kept / B always → "A Only
  when keepable (Rec.)" (2026-12-14) → core `salmonStampsFor` (keep.ts): a row open, varies or check

## Notes (main chat 2026-12-14)

- The split-row ask (hatchery steelhead in Keep, wild in Release: stamp under each box or once) was taken out: the owner's
  12-13 pick A already says "a stamp shared by two rows said once"; built that way (core `troutOf`, keyed on the document id).
- trout-refresh on today's side release moves trout limit words in the goldens (skeena-sedan-mill-jul15 "counts toward the
  5 · 1 total from these 4" → "counts toward the 1", ~20 hunks): not this ticket's; left out, filed T1566. Stamps on the trout
  rows are covered by unit tests (trout.test.ts, StampLines.test.tsx, Python test_t1563…).
