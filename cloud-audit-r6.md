# cloud-audit-r6: Region 6 regs audit (read only), DONE, PR #1050

- Branch audit/r6 (no ticket: ledger --claim-ref refused from cloud). Docs only, nothing under data/.
- Pages: docs/research/regs-audit/region-6-a.md (method, result, 1-50) and -b.md (51-123).
- App side read from staging release r-b533cb47afd5: water + regs-* + regs-sid, put back with
  pipeline.deliver.store.release.province_store (files are served un-gzipped: gzip them again first).
- Result: 123 waters, 19 x. Worst: Squirrel Lake rules bind nowhere; Little Rancheria River whitefish 15 not 5;
  François Lake outlet closure not drawn.
- Left: owner reads the PR; the Mac arms it. Fixes are curation tickets, not done here.
