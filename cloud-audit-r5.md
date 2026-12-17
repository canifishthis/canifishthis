# cloud-audit-r5 restart page

Region 5 regs audit (read only). HANDED OVER to a new thread on the CanIFishThis environment (owner switched env 2026-12-17).
Branch audit/r5 (claim-ref push was refused, 403), page docs/research/regs-audit/region-5.md (stub, header + empty table). No PR opened.
Synopsis: Region 5 water pages are PDF pp.49-53 = printed pp.43-47 (printed = PDF - 6); regional rules PDF p.48 (printed 42). pdftotext -layout loses the tributary and stocked marks: read them from page images (pdftoppm -r 110).
App side not read: this session could not reach data-staging.canifishthis.ca. The repo regs-5 fixtures (app/packages/data/dev/regs-release, app/fixtures/trout) are small subsets (148 cells), not usable for the audit.
Next: fetch manifest -> regs-5, compare in synopsis order, push every 10 waters, docs PR.
