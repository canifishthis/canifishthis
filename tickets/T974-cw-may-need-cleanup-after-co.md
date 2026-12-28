# T974 — Classified Waters "may need" note: take it out of the app

Status: OPEN — the law answered T973's question (T1876, owner 2026-12-24); no officer is needed. The data has no "may need"
unit any more. Left: the optional file's old tables and the app's note path, once no app that reads them is supported.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T974 | Classified Waters "may need" note: take the note and its tables out | OPEN | | the app note, `cw_note` / `cw_year` / `section_cw` |

Release: future
Affects: data

Source: owner 2026-11-20 12:38: "we want to ticket cleaning this up once we get contact with a CO", about T973's
"may need" note ("Stellako River Class II may apply here: the Endako has its own line without Classified Waters.
Check with a CO.") and its separate optional data file, which apps before 0.8.4 ignore.

## Work
- The app: remove `mayWhyTxt`, `inp.mayNeed`, `CarriedNote` and the `LIC.MAY_WHY` words. T1876's fold uses the new tables.
- The data: `CarriedUnit`, `designation_carried`, `cw_through` and `carried_year`, and the switch
  `A_ROWED_NO_UNIT_WATER_CARRIES_THE_UNIT`. One case still writes it: a classified water whose unit stops at its own water
  below a creek (no such creek on the 2026-12-22 release).

## Acceptance
No "may need" note is left in the app or the data.

Depends: T1876 in a release. Size: S. Owner: no.

## Owner

- [x] 2026-11-20 — (Not needed: B.C. Reg. 125/90, Schedule A says it, T1876.) Ask a Conservation Officer (Q181): is a tributary with its own no-unit row (Grave Creek under the Elk, Gosnell under the Morice, the Endako under the Stellako) inside the river's Classified Waters "[Includes Tributaries]"? Until then the app shows a "may need" note. Your words: "we want to ticket cleaning this up once we get contact with a CO".
