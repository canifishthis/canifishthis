# T1559 — The "Who says so" sheets read better

Status: OPEN — in T1606 (owner 2026-12-17: "Those three plus T1109")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1559 | Make the "Who says so ›" sheets (Gear, Method and the other tabs) clearer and more useful; they stay | OPEN | — | A (owner pick 2026-12-18) built; PR to merge |

Release: this release
Affects: both apps

Source: owner 2026-12-13 ~00:25 MST, answering T1550 ("drop Who says so on Gear and Method?"), verbatim: "Keep it but ticket
making the sheets better in future".

Where: `app/packages/core/src/regs/sheets/allsources.ts`, `core/src/tabSources.ts`, `ui-native/src/regs/SheetBody.tsx`.
What the sheets carry today that the synopsis link does not: who made each rule (Province / this water's / the downstream water
it came from), the waters each rule applies to, each rule's own title and one tap on its exact words. The owner found a sheet
per section "pointless" next to the synopsis link (T1550), so the work is to make the sheet worth its tap.

## Proposal (2026-12-18, built on staging web, Vedder River Gear sheet)
- A (recommended): titled "Who says so: Gear", water and day under it; rules grouped by who made them, nearest first (this
  water, downstream water, named area, federal or park, region, all of B.C.), the shared "where it applies" said once per
  group, and each rule with the book's exact words and its page. Built on this branch (`srcsSheet`, `SRCS_SHEET` words).
- B: as A, the all-of-B.C. group folded. C: today's list plus the exact words. D: keep today's sheet.
- New words (proposals): "Who says so: <section>", "This water’s own rules", "From <water>, downstream", "Named area:
  <name>", "Federal or park rules", "All of B.C.", "N rules".

## Owner
- [x] 2026-12-18 — Which "Who says so" sheet should ship? A / B / C / D → "A: grouped, exact words (Rec.)" (2026-12-18)
- [x] 2026-12-13 — Drop "Who says so" on Gear/Method? → "Keep it but ticket making the sheets better in future" (2026-12-13)
