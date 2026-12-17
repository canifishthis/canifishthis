# cloud-audit-r5 (Region 5 regs audit), 2026-12-17

Done. Branch audit/r5, PR #1057 (docs only, not armed). Claim-ref refused (git 403): no ticket.
Page: docs/research/regs-audit/region-5.md. 183 rows of printed pp.43-47 checked; 11 waters wrong in 10 findings.
How the app side was read (reusable for other regions): download manifest + water, regs-*, regs-sid from
data-staging, gzip them under <dir>/r-<id>/, then pipeline.deliver.store.release.province_store(<dir>/r-<id>).
Per water: water file tables entry/rule/ruleset/item/part; a part's rules = ruleset reach + trib (trib = inherited).
Left for the Mac: arm PR #1057 after a read; findings are for the data owner, no data change here.
