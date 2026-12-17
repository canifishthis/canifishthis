# cloud-audit-r7a: Region 7A regs audit (restart page)

Branch `audit/r7a` (ticket claim-ref push was refused with HTTP 403 from the cloud, so no ticket). All work pushed.
Findings: `docs/research/regs-audit-7a/` (README + p59, p60, p61). 123 waters + the Zone A page checked, 8 wrong,
all "where" (closures not drawn: Nation Arm, Nulki, Davis Bay, Williston Causeway bait ban; 400 m sign guesses on
Chichouyenily and Weston; a wrong "stocked" mark on McMillan and Mugaha).
Gap: "app says" was the curated rows, NOT the staging regs-7a file (this session's network blocked
data-staging.canifishthis.ca). Next: on the CanIFishThis env, check the 8 ✗ rows (and spot-check ✓ rows) against
the staging regs-7a file, then open the docs PR (unarmed). before_push.py --no-tier was not finished (no .venv here).
