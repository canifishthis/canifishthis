# Regs audit, Region 1 (Vancouver Island): what the app shows against the synopsis

Owner, 2026-12-17 (brief for threads 7-15), verbatim: "Compare what the app shows
(https://data-staging.canifishthis.ca/release/manifest.json -> the regs-<R> file) against the synopsis
(data/source/bc_copyright/fishing_synopsis.pdf, Region <R> pages). Read the PDF directly: never start from the parsed
rows and look for confirmation. Per water: limits, sizes, dates/closures, gear/bait, species, and where the rule starts
and ends. Unsure counts as ✗, never "?". Change nothing under data/."

## State (2026-12-17, cloud thread "Audit Region 1 regulations")

- Done: the synopsis side. All 214 Region 1 table rows (book pages 14-19, PDF pages 16-21) read from the rendered
  pages, in book order, with marks and management units: `p14.md` … `p19.md`. Regional rules (book p.13) below.
- Not done: the app side. This session ran on the Default cloud environment, whose network refuses
  `data-staging.canifishthis.ca`, so the regs-1 file was never read. Every row is `✗ not checked` until it is.
- Next step (a session on the CanIFishThis environment): fetch the manifest, open regs-1 (with core for item names),
  fill "app says" per row, and mark ✓ or ✗ with the reason.
- No ticket: `ledger.mjs --claim-ref` was refused from this session (git 403 on the claim ref).

## Regional rules (book p.13, PDF p.15), read from the page

- Summer closure: no fishing in any stream of MU 1-1 to 1-6, July 15-Aug 31 (tables list exceptions).
- Single barbless hook: all streams of Region 1, all year. Bait ban: all streams of Region 1, all year (exceptions in
  the tables); and all streams of MU 6-12 and 6-13, Nov 1-Apr 30.
- Region 1 daily quotas (not Haida Gwaii): trout 4, not more than 1 over 50 cm (2 hatchery steelhead over 50 cm
  allowed), 2 from streams (must be hatchery); release all wild steelhead, all wild trout from streams, all char
  (includes Dolly Varden). No general minimum size for trout in lakes or hatchery trout in streams. Bass unlimited;
  crayfish 25; kokanee 5 (none from streams); white sturgeon catch and release only; yellow perch unlimited.
- Haida Gwaii daily quotas: trout/char 5, not more than 1 over 50 cm, 3 Dolly Varden, 2 from streams; release
  trout/char under 30 cm from streams and all wild steelhead; kokanee 10 (none from streams).
- Possession = 2 daily quotas. Annual: 10 steelhead in B.C. per licence year (hatchery only kept).

## Found while reading the PDF: a hidden older text layer

PDF page 17 (book p.15) carries text that is not drawn on the page: an older copy of the book p.16 rows (Puntledge
to Salmon River). A reader that takes the PDF's text layer, not what is printed, gets rows that are not in the book.
Differences from what is printed:

| hidden text says | printed page says (p.16) |
|---|---|
| REGAN LAKE 1-6 "Trout release; bait ban, single barbless hook" | no Regan Lake row at all |
| Qualicum River closure "Aug 10-Oct 15" | "Aug 15-Oct 15" |
| Reginald, Rowbotham: "Trout release" | "Trout catch and release" |
| St. Mary Lake 1-11 | St. Mary Lake 1-1 |
| no Rogers Creek row | ROGERS CREEK 1-7 "No Fishing Dec 1-Apr 30" |

A text search of `data/curated/regulations/synopsis/region-1.json` (after the PDF was read) finds no "Regan" and no
"Aug 10", so the parsed rows seem not to have taken the hidden layer. Still check these five in the app.

## Unsure, counted ✗ until checked

- Nanaimo River, "No Fishing from the Cedar Road Bridge upstream to the Hwy 19 bridge, Sept 1-Oct 15": the "15" has
  a stroke through it on the printed page (zoomed at 400 dpi). Oct 15, or a struck date with no new one?
