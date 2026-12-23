# T1711 — The yearly book tools read every changed rule and keep the owner's edits

Status: OPEN — built, waiting to merge.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1711 | The yearly book tools read every changed rule and keep the owner's edits | OPEN | — | the pull request; the next parse the owner runs is the first real use |

Release: next release
Affects: repo only

Thirteen bugs the bug hunt found and the owner answered "Yes, a bug" to on the All findings page (2026-12-22). Proofs:
`bug-hunt/proof.md` in the project files, by ref. No parser was run and no curated file changed.

| ref | the bug | now |
|---|---|---|
| parsing-1 | a changed row counted as "already ingested", so its new rule was never read | a row is done only when the catalogue holds its words and marks; the runbook points at the new book |
| parsing-2 | credits ran out in a repass and its findings were gone | run `repass` again: it goes on where it stopped |
| parsing-3 | a parse in two runs left the first part unchecked | `unreviewed.json` lists them, `status` prints how many |
| parsing-5 | a re-parse dropped a canal or lake a curator added | the waters of the edited entry stand; each one the new match sees otherwise is named |
| parsing-6 | one bad answer stopped the ingest | it is refused when it arrives (kept in `rejected/`), the others go on |
| parsing-7 | the gate took a turned-around size limit, a wrong count for a size, an invented "no limit" | all three are refused |
| parsing-8 | a row with moved line breaks was paid for again | one comparison of words for both steps |
| parsing-9 | a row with no matched water was sent without its findings | they are sent |
| parsing-10 | after a failed save, ingest's own writes read as edits | the ledger is written after each region |
| parsing-11 | `parse-dry` deleted the last answers | it has its own folder |
| parsing-x1 | a row printed twice made the count wrong | exported once with both pages; other words stop the export |
| r2-curate-1 | a kept placement was lost at the next re-parse | the ledger holds the parser's version, so the entry stays an edited one |
| r5-new-1 | the weekly check read only the old address | every address of the book is read, links with no years too |

## Checked
- The new gate checks pass on every entry in the catalogue today: 255 counts for a size, 49 "no limit" rules, none refused.
- The Province's page as served on 2026-12-22 gives one address for the book, so the weekly check says the same as before.

## Not checked
No parse, review or repass was run (owner only). `run_parse.sh` was only read and syntax-checked.
