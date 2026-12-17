# cloud-audit-r8 (2026-12-17): Region 8 regs audit — DONE, PR open

- PR #1051 (branch audit/r8): docs/research/regs-audit/region-8.md. Docs only, not enqueued (Mac or owner arms it).
- 107 water rows + regional page p.68 checked against release r-b533cb47afd5. 6 findings, 10 boundary points not checked on a map.
- Method: download water + every regs-<R> + regs-sid from staging (served un-gzipped: re-gzip, sha256 matches manifest),
  `province_store(<dir>)`, then rule reach per part (`ruleset.reach`) and main-stem metres from `part_line`.
  Note: `part.km` is the km position at the part's top end, not its length.
- Left for the Mac: check the 10 boundary points on a map; owner decides the 6 findings (Shuswap release extent,
  Similkameen in Region 2/3, Shannon netted bass/perch, Vaseux lagoons, McRae falls ~2 vs ~4 km, Headwater #1).
- No ticket: --claim-ref refused from cloud.
