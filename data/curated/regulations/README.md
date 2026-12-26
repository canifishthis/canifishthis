# `regulations/` — the synopsis corpus and the book

| path | kind | written by | read by |
|---|---|---|---|
| `synopsis/region-*.json` | parsed, then curated | the parser (`run_parse.sh`, HUMAN-ONLY — spends credits); review app write-through (entry / rule marks) | reach run (`CURATED.regulations.synopsis`), bundle, review app |
| `local_closures/region-*.json` | authored (T981: the owner's accepted rows only) | `pipeline.regs.local_closures.write_region` | a second entry source beside `synopsis/` (reach run, bundle): waters a city or park authority closes, each citing that authority |
| `closed_lake_parts.geojson` | authored (T1801) | hand, over the Province's lake outline | the bundle (`pipeline.deliver.closed_parts`): the closed part of a lake as a shape, coloured on the Game fish map on its rule's own days; each shape's `note` holds its evidence |
| `classified_waters_law.json` | source text (T1942) | `python -m pipeline.regs.classified_law --read PAGE.html`, from a saved copy of the law's page | the classified waters check: B.C. Reg. 125/90, Schedule A, one row per item, with the date it is current to |
| `book_name_links.json` | authored | hand | a book water name -> the FWA water(s) it means (matcher) |
| `synopsis_raw_data.json` | machine-made, adopted (T1383: in git, not a bucket pin) | `pdfplumber` over the synopsis PDF (`pipeline.regs.extraction.extract_synopsis`, no LLM); a new book's is copied in (`docs/runbooks/annual-synopsis.md` step 9) | the parser's batch export (rows, `rows_digest`), ingest, the review tool, the extractor baseline |
| `row_boxes.json` | machine-made (T1383: in git) | `python -m pipeline.regs.extraction.row_boxes` (cut from the extraction above and the repo PDF) | the release's book highlight of every rule (`rules[].book_box`), the review tool's row crops |
| `reference/*.md` | source text | transcribed by hand from the printed synopsis | answers glossary |
| `word_reads.json` | accepted (machine-made, then accepted) | `python -m pipeline.atlas.reach.word_reads --run <reach run> --out …` after reading the moves | reach run: a listed printed-word read that stops matching stops the run (T679 D4) |
| `under_closure_calls.json` | authored (the owner's rulings) | hand | the UI export: a dated water release (`release`) or a water row's quota (`quota`) that speaks / is silenced under a blanket closure is refused unless listed here with why (T679 #12; was `closures.*_UNDER_CLOSURE_KNOWN`) |

Back up `synopsis/region-*.json` before any write (AGENTS A2). The files in `synopsis/` and `reference/` are
globbed by their readers, so the folders hold nothing else (no README inside them).
