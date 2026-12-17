# cloud-audit-r3 (Region 3 regs audit, read only): handed over

This thread ran on the Default env (staging blocked) and stopped; a new thread on CanIFishThis takes over.
- Branch audit/r3 is pushed: docs/research/regs-audit/region-3.md holds the brief (owner's words) and an empty findings table.
- The ticket claim push (ledger --claim-ref) was refused with HTTP 403, so the branch is audit/r3 as the owner said.
- Book: Region 3 = PDF pages 29-34 = printed pp.27-32 (regional rules p.28, waters pp.29-32). pdftotext -layout
  mixes up multi-line rows (Adams Lake/River, Clearwater, Fraser): read rendered images
  (pdftoppm -r 150, cut each page in 3 strips). No ✱ (tributaries) mark on Region 3 rows; fish icon = stocked; CW only on
  Thompson River (downstream of Kamloops Lake). p.28 right column: steelhead closures also Nahatlatch R. below the lake and
  Stein R. Jan 1-May 31, Frances and Hannah lakes Jan 1-May 31, Seton R. below Seton Lake Apr 1-May 31.
- Decoding: pipeline.deliver.store.release.province_store(<release dir with manifest, water, every regs-*, regs-sid>)
  then .answers() / .export_subset(). The repo's fixture releases are subsets (akey out of sequence): use staging's full files.
- .venv: python3 -m venv .venv && .venv/bin/pip install -r requirements.txt -c constraints.txt (the hook did not make one).
