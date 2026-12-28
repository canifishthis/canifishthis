# T1566 — A trout fixture refresh on today's data changes trout limit words in the goldens: explain before it lands

Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1566 | A trout fixture refresh on today's data changes trout limit words in the goldens (Skeena at Sedan Mill: "counts toward the 5 · 1 total from these 4" → "counts toward the 1"); explain each before it lands | OPEN | — | find whether each changed golden line is a real rule change or a pipeline fault; re-anchor humphrys |

Release: future
Affects: repo only

Source: main chat 2026-12-14 (T1563). `scripts/trout-refresh.sh --release data/generated/side/trout-refresh/release/r-bdd4b2152647`
(the side release the T1563 lane built from the live bundle on 2026-12-13, with T1563's stamp code, which adds a field and
changes no number) passed all five steps once two cases were re-anchored, and re-cut `app/fixtures/golden/trout-a11y.json`
with ~20 hunks of limit words that are not T1563's. First hunk, `skeena-sedan-mill-jul15`:
- before: "Brook trout. 30 cm (12 in) or longer. counts toward the 5. until Dec 31, then closed to all fishing"; Brown,
  Cutthroat, Rainbow, Steelhead "counts toward the 5 · 1 total from these 4"
- after: each "counts toward the 1"; Lake trout loses "only 3".
The whole diff: `tickets/T1566-files/trout-a11y-drift.diff`. `taps.json` moved only its answers/store digests. The refresh was
reverted on T1563's branch (it carries no fixture change).

Also: `humphrys-jul15` / `humphrys-nov01` (pipeline/tools/emit/trout_vectors.py) anchor on line 360246200, which the rebuilt
stream network no longer has; Humphrys Creek's main section is now line 360853502, 0-12789 m (same 0 m start).

## Work
- For each changed golden line: read the synopsis (the repo copy's page and row) and the parsed rows for that water; say
  whether the new words are the rule (a parse or data fix since the goldens were cut) or a fault (pipeline regression).
- A fault: find the commit (bisect the side release build) and fix it in its own PR. Real: land the refresh with the
  re-anchor and each changed line explained in the PR.

## Done with the 1.1.0 data (r-fe932c00c8d0, 2026-12-28)
- `humphrys-jul15` and `humphrys-nov01` anchor on line 360853502.
- The Skeena hunks are real: Region 6 allows "1 trout from streams July 1-Oct 31" (p.49), so on July 15 every trout there counts
  toward the 1. Steelhead and lake trout count toward it too.
- Not done: the other hunks of the old diff were not read one by one here. The answers diff of 1.1.0 was.

## Acceptance
- Every changed line in the diff is named real (with the synopsis row) or fixed; `scripts/trout-refresh.sh` passes; the
  goldens then carry T1563's row stamps (16 rows: steelhead, Shuswap rainbow, Shuswap Lake char, Kootenay Lake rainbow).

Depends: — Size: M. Owner: no (yes if a rule reading is unclear). Default: goldens stay as they are until explained.
