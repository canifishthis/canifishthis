# cloud-audit-r7a (Region 7A regs audit, read only), 2026-12-17

Branch audit/r7a (ledger --claim-ref push refused from cloud; no ticket). Pages: docs/research/regs-audit-7a/ (README + p59-p61).
Done: book pp.58-61 (PDF 64-67) and the app side of all 123 waters from STAGING regs-7a (release r-b533cb47afd5);
this thread's env reached data-staging. 7 ✗, all "where": Nation Arm, Nulki, Davis Bay, Williston Causeway bait zone
(undrawn_part notes, not on the map); Endako (whole river one Region 6 part, 7A row binds nothing); Chichouyenily and
Weston (400 m sign spot is a guess).
How: download water + all regs-* + regs-sid from the manifest, put them under <dir>/r-.../, manifest.json in <dir>/r-.../,
then pipeline.deliver.store.release.province_store(Path(<dir>/r-...)).export_subset(). The .gz URLs come back already
decompressed (curl writes raw sqlite): re-gzip before province_store.
Next: docs PR (unarmed). Left for the Mac: nothing to run; the owner rules on the ✗ rows.
