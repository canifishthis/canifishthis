# T1550 — Gear and Method: drop the "Who says so" link

Status: OPEN — 0.12.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1550 | The Gear and Method tabs lose their per-section "Who says so ›" sheet link; the direct link to the synopsis page stays | CLOSED (kept) | feat/T1550-T1552-regs-content | owner 2026-12-13: keep the links; the sheets get better later in T1559 (filed in PR #877); no code change |

Source: owner 2026-12-13 ~02:30 UTC (rc.2, internal), verbatim: "in the gear and method tab the link to "who says so" i think
should be removed since we have the link to the synopsis page directly. for each section the extra page seems pointless".

Where: `app/packages/core/src/tabSources.ts` (a block's source line: the outbound links, then at most one sheet, "Who says so
›"; `whoSays`/sheet part near line 109) and the sheets it opens (`core/src/regs/sheets/allsources.ts`, words in
`core/src/regs/words.ts`).

What to build: on the Gear and Method tabs only, the source line keeps its direct synopsis link and drops the "Who says so ›"
sheet link. Other tabs keep theirs unless the owner widens it (ask: "the same on the other tabs?" as part of the proof
question). Whole-string tests updated (rule 33). Check that nothing the angler needs is only on that sheet (the sheet's
content per section: if any section's sheet carries something the synopsis link does not, list it for the owner before
removing; AGENTS "ask before filtering content").

Proof: web 1280 and phone 360 on a water with Gear and Method rules, before/after.

## Sheet-only content (checked 2026-12-12, AGENTS "ask before filtering content")

The Gear and Methods "Who says so ›" sheets (`srcs:gear`, `srcs:ways`, `srcs:boats`, `srcs:always`, `core/src/regs/sheets/sources.ts`
`srcsSheet` / `ruleRow`) list one row per rule behind the section. Each row shows what the direct "B.C. Synopsis p.N ↗" link does not:
- who made the rule (the level words, "Province · Region 6 · This water's", or the downstream water it came from);
- where the rule applies (`applies`, `applies_trib`: the waters it names);
- the rule's own title and, one tap on, its own sheet (the rule's exact words, its role, what it overrules).
The synopsis link shows only the page(s) and the highlighted passage. So the link stays on both tabs until the owner says to drop it
knowing that. The word "Who says so" is those rows' own name. Ask: drop it on Gear and Methods anyway, or keep it?

## Owner
- [x] 2026-12-13 — T1550: drop "Who says so ›" on Gear and Method, or keep it (the sheets hold the level words, applies/applies_trib and a link to each rule's own sheet)? → "Keep it but ticket making the sheets better in future" → kept; sheet improvement is T1559 (2026-12-13)
