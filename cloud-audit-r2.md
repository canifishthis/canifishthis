# cloud-audit-r2 (Region 2 regs audit, read only)

State 2026-12-17 06:17Z: HANDED OVER. This session (Default env) could not reach data-staging; a new thread on CanIFishThis takes over. No findings written, no PR.
- Branch audit/r2 pushed (= origin/main, empty). Ticket claim (--claim-ref) refused: HTTP 403 on refs/claim/*.
- Synopsis Region 2: regional rules PDF page 23 (printed 21); water tables PDF pages 24-28 (printed 22-26), ALICE LAKE to WOLF LAKE.
- pdftotext -layout reads the tables cleanly; the tributaries asterisk comes out as U+F0DC. Row grouping: check the page image (rules are centred on their water).
- Red text (recent change): Fraser R. 'No Fishing for steelhead Fraser River Mainstem Aug 15-Dec 31'; Stave R. Northrop Spawning Channel closure.
- Decoder: pipeline.deliver.store.release.province_store(<release dir>) -> .answers(), .export_subset() (see app/tools/regs-recut/page_blocks.py). Needs the whole release folder from the manifest.
- Default env has no .venv: run CLAUDE_CODE_REMOTE=true CLAUDE_PROJECT_DIR=$PWD bash scripts/cloud-session.sh (pre-push hook needs .venv).
