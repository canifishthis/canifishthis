# cloud-audit-r4 restart page (2026-12-17)

Region 4 regs audit (read only): DONE. PR #1056 (branch audit/r4), docs only, open and not armed.
- Page: docs/research/regs-audit/region-4.md, with all 224 rows checked and 11 finding rows (+7 that follow rulings).
- App read: staging r-b533cb47afd5 through province_store (manifest dir + gz files laid out as release/), then
  Store.answers() ladder per part + rows.decided on chosen days, and Store.export_subset() for labels and licence.
- Worst: Bighorn Creek gets no Wigwam rule (keep 2 vs release); Mobbs Creek closed all year; Columbia speed
  limit starts at Fairmont not Mud Lake. Lake pass-through of ✱ rows is ruled (T18), not counted.
- Left for the Mac: arm/merge #1056; decide whether a ✱ passes through a lake (affects regs, not this PR).
