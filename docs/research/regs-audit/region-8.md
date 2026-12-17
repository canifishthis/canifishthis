# Regs audit, Region 8 (Okanagan): what the app shows vs the synopsis

Read only. Source: `data/source/bc_copyright/fishing_synopsis.pdf` (2025-2027), Region 8 pages: PDF pages 74-77
(printed 68-71). App side: the `regs-8` file of https://data-staging.canifishthis.ca/release/manifest.json.
Unsure counts as ✗. Waters go in synopsis order.

## Status

Started 2026-12-17 by a session on the Default cloud environment, which cannot reach data-staging.canifishthis.ca:
no water is compared yet. A session on the CanIFishThis environment takes over.

Notes for the next session:
- Region 8: PDF pages 74 (regional regulations), 75-77 (water tables, printed 69-71). Render them
  (`pdftoppm -f 75 -l 77 -r 110 -png`): the stocked-lake and tributary marks are pictures, not text.
  The only tributaries mark (`*`) in Region 8 is on SIMILKAMEEN RIVER (p.77).
- The regs-8 file is binary frames: decode the release with `pipeline.deliver.store.release.province_store(<release dir>)`
  (needs the whole release: water, regs-sid and every regs-<R> file). The trout fixture release is a cut and does not decode.
- `ledger.mjs --claim-ref` was refused (403) from the cloud: this page is on branch `audit/r8`, no ticket.

## Findings (wrong or unsure)

| water | app says | synopsis says (page) | why wrong |
|---|---|---|---|

## Checked and right
