# T1876 — Creeks of a classified river need its licence, as the law says

Status: IN PROGRESS — built; it needs the data build, then the app's line that says why

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1876 | Creeks of a classified river need its licence, as the law says | IN PROGRESS | — | the data build; the app's fold and its link (words to the owner) |

Release: this release
Affects: both apps, data

Source: owner's note on r26-people-1 and his answers to q-words-80 and q-words-81 (2026-12-24), after a write-up of the law.

## The law

B.C. Reg. 125/90 (Angling and Scientific Collection Regulation), Schedule A, read 2026-12-24:
https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/125_90 . The head of its list of classified waters:
"Waters (includes unspecified tributaries unless indicated by an * before the name)". The * stands at the Horsefly, the
West Road and the Skeena's three items.

## Built

- **A row that prints no class is silent, not a "no"** (RULINGS Li5b). The walk goes on past it, and the creek and all above
  it take the first classified water below: the plain licence, on every tab. A row that SAYS "not a Classified Water"
  (Joseph Creek, Coal Creek below the bridge) still stops it. `reach/licensing.py`, POLICY_VERSION 62.
- **The Horsefly** (the law has the *): Moffat Creek, Little Horsefly River and McKinley Creek are carved out. McKinley
  Creek below McKinley Lake is named by the law's item 48, so it has its own record.
- **The lower Thompson** (Li5c): its record now reaches its tributaries, licence and stamp, Oct 1 to Dec 31.
- **Where the class comes from**: `Designation.law` keeps the law's item and its words; `licensing_by_law.jsonl` →
  `designation_by_law` → the release's `cw-through` tables `law_note` and `section_law`, one row per section, with the
  waters whose own row is silent. Installed apps do not read them.
- **No "may need" note is left** in the data. `cw-through` stays, with its old tables empty, for apps from 0.8.4 on. T974
  takes the note out of the app.
- The classified waters check holds the three rows where the corpus follows the law past the book (`LAW`).

The 18 creeks: Endako, Thautil, Gosnell, Bear, Magar, Nichyeskwa, East White, Line, Wahpeeto, Lean-to, Whiteswan Lake
outlet, Glacier, Grave, Sandown, Deep, Hevenor, Station, Two Mile. Before: a note, "may need". A 19th is expected: the
Nithi River flows into François Lake, and the Stellako's licence climbs that lake since T1752 (not in the old notes).

## What the build must show

- `designation_carried` empty; `designation_by_law` filled; the 18 creeks carry their river's unit on every section.
- Moffat Creek and Little Horsefly River: no unit and no note. McKinley Creek: only below its lake.
- The Nicola, Spius, Coldwater, Deadman and Bonaparte ask for the licence and the stamp, Oct 1 to Dec 31.
- The binding diff changes licensing only: no rule moves.
- The pins move: `python -m pipeline.regs.classified_waters --write-pins BUNDLE`, read, then commit. It empties `to_cut`.
- Every stream that flows into the lower Thompson is in now, rowed or not: Guichon Creek too, which the card did not name.

## Left

- The app's fold and its link: words and picture to the owner first. Agreed on the cards: "The book's line for this creek
  has no class. B.C.'s law counts creeks that flow into a classified river." and “The book does not say it for these creeks.
  B.C.’s law does.”
- Deena Creek (Haida Gwaii) is the Thompson's case: no word on tributaries in the book, no * in the law. Not asked yet.
- Crag Creek joins the Dean at the very top of its Class I stretch, and a creek with a row of its own is kept out at a
  cut (`_joiners_at`). By the law it counts. It is closed all year, so only the small streams above it miss the licence.
- The law as a data source of its own: a proposal, not built.

## Owner

- [x] 2026-12-24 — q-words-80: "a" ("Yes, it counts like its river"). Note: "We also want to say where the classified came from.
  Also what do you mean * in the law? What are these laws?"
- [x] 2026-12-24 — q-words-81: "a" ("Yes, with a line that says why"). Note: "Add a link to where in the bc law too? Maybe bc law
  should be a new data source idk..."
