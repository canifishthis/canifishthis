# T1597 — iPhone: Cowichan regs page had no White sturgeon / Crayfish rows that Android showed

Status: DROPPED — no bug: the data has both rows and the iPhone draws both; the shot stops one row higher

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1597 | iPhone: Cowichan regs page had no White sturgeon / Crayfish rows that Android showed | DROPPED | | none: no bug |

Source: T1567 store shots, 2026-12-15. Frame 2 (`15-split-rules`, Cowichan River regs). Android raw (2026-12-14,
staging data of that day) lists White sturgeon and Crayfish rows; the iPhone run of 2026-12-15 (probe run
ios-2026-12-15T10-23-52) scrolled to the page footer and found no "White sturgeon" row. rc.5 data went out the same
day, so this is either an iPhone bug or a data change. KeepTab/KeepBlocks show no row filter.

## Owner (2026-12-15, verbatim answer)
- [x] 2026-12-15 — Frame 2 sturgeon/crayfish rows missing on iPhone: what first? → "A: Find out first (Recommended)" (2026-12-15)

## Found (2026-12-15)
- Data: the section is `gnis:12227` (akey 227); in r-cfb8e97ccdb7 and r-84bc248084d8 its rows_frame 568 lists row 5 (WSG, closed)
  and row 13 (CRA, 25 a day). The simulator's regs-1 file is byte-identical to r-cfb8e97ccdb7's.
- The iPhone drew both: its log for the probe run has accessibility reads of "White sturgeon — what it looks like" and
  "Crayfish — what it looks like" (`KeepBlocks.tsx` picture buttons).
- The probe missed them: Maestro's text match is whole-text, and on iOS the row's name, value and arrow are one button
  (`KeepBlocks.tsx` ~475), so "White sturgeon" never stands alone. Android has one node per Text.
- The shot ends at Yellow perch because the iPhone's page top is taller (status bar, month letters): the two rows sit
  just under the scroll area's foot. An angler on iPhone sees the right rows.

Severity: none (no bug); was: unknown until found (could change what an angler reads). Model: Opus. Size: S. Owner: no.
