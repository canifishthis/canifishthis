# T1559 — The "Who says so" sheets read better

Status: OPEN — in T1606 (owner 2026-12-17: "Those three plus T1109")

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1559 | Make the "Who says so ›" sheets (Gear, Method and the other tabs) clearer and more useful; they stay | OPEN | — | proposal (AGENTS 34d): options built in the app, owner picks |

Release: this release
Affects: both apps

Source: owner 2026-12-13 ~00:25 MST, answering T1550 ("drop Who says so on Gear and Method?"), verbatim: "Keep it but ticket
making the sheets better in future".

Where: `app/packages/core/src/regs/sheets/allsources.ts`, `core/src/tabSources.ts`, `ui-native/src/regs/SheetBody.tsx`.
What the sheets carry today that the synopsis link does not: who made each rule (Province / this water's / the downstream water
it came from), the waters each rule applies to, each rule's own title and one tap on its exact words. The owner found a sheet
per section "pointless" next to the synopsis link (T1550), so the work is to make the sheet worth its tap.

## Owner
- [x] 2026-12-13 — Drop "Who says so" on Gear/Method? → "Keep it but ticket making the sheets better in future" (2026-12-13)
