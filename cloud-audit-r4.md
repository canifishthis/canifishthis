# cloud-audit-r4 restart page (2026-12-17)

Region 4 regs audit (read only). This session ran on the Default env and could not reach data-staging; handed to a new
thread on CanIFishThis.
- Branch `audit/r4` pushed from origin/main, no commits yet. `ledger.mjs --claim-ref` push was refused (403).
- Region 4 in the synopsis PDF: pp. 35-36 regional rules, water tables pp. 37-42.
- regs-<R>.sqlite blobs: byte 0x02 = raw DEFLATE with the table's zdict (app/packages/data/src/regs/blob.ts); python
  zlib.decompressobj(-15, zdict) reads them.
- No findings written yet.
