# T1357 — Access tags written whole by Python: each part's tags, words and tap sentence in the release

Status: OPEN — built on branch feat/T1357-access-tags-python (not pushed): the bundle's union shares (`section_land`), the composer (`deliver/answers/access/`), the release file `access-tags/1` (OPTIONAL; `access/1` unchanged), the vectors `app/fixtures/access/` (with every chain's span list for T1358), the whole-release check (run by the release build: a missing row or a count over 10% off the sheet stops it); on the 12-01 bundle (side copy) 150 / 31 / 910 / 6,521 parts, 123 joinable spans. Left: the gate and PR (coordinator), the bundle rebuild + release in T1351

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1357 | Access tags written whole by Python: each part's tags, words and tap sentence in the release | OPEN | — | gate + PR (coordinator); the bundle rebuild and the release run the check (T1351) |

Source: owner 2026-12-01, T1191 ## Owner (his worry: "we want to make sure this is super clean and would never diverge"), picked "A: Python tags (Recommended)" on the sheet https://claude.ai/artifact/GXco46RMET3ZTHyw4NUCyU. His rulings of 2026-11-27 (T1191, Q5/Q6) set the tags. Owner 2026-12-01, verbatim: "make surew when sections merge in front end because of same rulkes etc thatr the tags are handled well" (a joined map entry shows ONE tag set for all its pieces).
## Work
1. A deliver step writes, for every part (and every unnamed section a page can be about), its tags in order, from `section_access` pooled by length: `No public access` (any no-access land) · `Permit needed` (any permit land) · `On Indigenous land` (wholly, >= 99.5%) / `Crosses Indigenous land` (any touch, no floor) · `On private land` / `Crosses private land` (same rule). Each tag carries its area names and the sentence a tap opens (sheet words; all words are proposals).
2. Ship them in the release's access file (rule 40: format by emitter); today's rows stay for 0.10 phones.
3. Shared vectors under `app/fixtures/access/` (as `app/fixtures/trout/`) and a check over the whole release: every part touching land has its tags; the 5 sheet waters pinned whole (Cowichan p1, Tlell p2, Coquitlam p4, Celistown, Blaney p5).
4. The map's no-access colour stays Python's `section_no_access` (unchanged).
5. (owner 2026-12-01) Joined parts: the app joins neighbouring parts of one water with the same `grp` and `run` that share a mark when the live salmon reads them alike (core `waterNav.ts` `mergeNav`). Every connected set of two or more pieces of such a chain gets its own row, keyed (item, pieces ascending), measured over all its pieces (On = >= 99.5% of the joined length, Crosses = any touch; subject "this part"); the check proves every one has its row; a shared vector pins one real joined span whose pieces differ (Cowichan River parts 1-2).
## Acceptance
Counts within the sheet's (150 / 31 / 910 / 6,521 parts); the vectors pass on both sides; the day answer of no part changes.
Depends: none. Blocks: T1358. Size: M. Model: Opus. Owner: no (words are his already-seen proposals).
