# cloud-audit-r7b (Region 7B regs audit, read only): DONE, PR open

2026-12-17: app side done on the CanIFishThis env. PR #1058 (docs only, unarmed, not enqueued), branch audit/r7b
(claim-ref refused, no ticket). Page: docs/research/regs-audit/region-7b.md.
- 58 of 58 waters, release r-b533cb47afd5. 4 rows ✗ (Dinosaur Lake; North, South and "Cameron Lakes" naming).
- Method that worked: download water + every regs-* + regs-sid to <dir>/r-.../ with manifest.json beside them (curl gets
  them already gunzipped: re-gzip), then pipeline.deliver.store.release.province_store(dir) -> .answers(), .export_subset();
  decided answer per water/part/day/fish: pipeline.deliver.answers.encode.tap(A, X, item, part, m, d) ->
  ['rows']['fish'][F][origin]['decided'] (answer + steps).
- Left for the Mac: arm PR #1058 when CI is green. Nothing else.
