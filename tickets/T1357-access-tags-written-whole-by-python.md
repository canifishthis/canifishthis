# T1357 — Access tags written whole by Python: each part's tags, words and tap sentence in the release

Status: OPEN — owner picked 2026-12-01 (T1191 option A); for 0.11.0; the data release (T1351) carries it

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1357 | Access tags written whole by Python: each part's tags, words and tap sentence in the release | OPEN | — | the bundle step, the release rows, the shared vectors, the check |

Source: owner 2026-12-01, T1191 ## Owner (his worry: "we want to make sure this is super clean and would never diverge"), picked "A: Python tags (Recommended)" on the sheet https://claude.ai/artifact/GXco46RMET3ZTHyw4NUCyU. His rulings of 2026-11-27 (T1191, Q5/Q6) set the tags.
## Work
1. A deliver step writes, for every part (and every unnamed section a page can be about), its tags in order, from `section_access` pooled by length: `No public access` (any no-access land) · `Permit needed` (any permit land) · `On Indigenous land` (wholly, >= 99.5%) / `Crosses Indigenous land` (any touch, no floor) · `On private land` / `Crosses private land` (same rule). Each tag carries its area names and the sentence a tap opens (sheet words; all words are proposals).
2. Ship them in the release's access file (rule 40: format by emitter); today's rows stay for 0.10 phones.
3. Shared vectors under `app/fixtures/access/` (as `app/fixtures/trout/`) and a check over the whole release: every part touching land has its tags; the 5 sheet waters pinned whole (Cowichan p1, Tlell p2, Coquitlam p4, Celistown, Blaney p5).
4. The map's no-access colour stays Python's `section_no_access` (unchanged).
## Acceptance
Counts within the sheet's (150 / 31 / 910 / 6,521 parts); the vectors pass on both sides; the day answer of no part changes.
Depends: none. Blocks: T1358. Size: M. Model: Opus. Owner: no (words are his already-seen proposals).
