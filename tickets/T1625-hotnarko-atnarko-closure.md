# T1625 — Hotnarko River: does the Atnarko all-year closure close it (the app) or not (RULINGS T8's example)?

Status: DONE — d647af00a: the owner ruled the app right; RULINGS T8's example now says the Atnarko closure closes the Hotnarko

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1625 | Hotnarko River: does the Atnarko all-year closure close it (the app) or not (RULINGS T8's example)? | DONE | d647af00a | — |

Filed 2026-12-17 from the regs audit, `docs/research/regs-audit/SUMMARY.md` open question 4 (Region 5 page,
"Question for the owner"). Read only: nothing under `data/` or in code changed.

## Owner
- [x] 2026-12-17 — Hotnarko: app or T8 example? (owner asked: "Check the synopsis first")
  Owner, 2026-12-17, verbatim: "App is right (Rec.)". Done in d647af00a: T8's example corrected; no data or answer changed.

## What the synopsis says (repo copy, `data/source/bc_copyright/fishing_synopsis.pdf`)
Printed p.43 = PDF page 49, Region 5 table. Line numbers are the PDF page's extracted text (PyMuPDF `get_text`).
The `data/source/bc_copyright/fishing_synopsis.2026-08.pdf` copy prints the same words at the same place.

- Lines 19-25, the row's name; the ✱ (Wingdings2 glyph) is printed before "EXCEPT", line 21:
  "ATNARKO/BELLA COOLA RIVERS ✱ EXCEPT: Burnt Bridge Creek upstream of Sitkatapa Creek, Hunlen Creek upstream of
  Hunlen Falls, and Young Creek upstream of Hwy 20 (see separate entries for these three waters)"
- Line 29: "No Fishing upstream of Tweedsmuir Provincial Park plus Tenas Lake, Apr 1-June 30"
- Line 30: "No Fishing from Tenas Lake to fishing boundary signs near Atnarko Park campsite"
- Line 33: "EXCEPT: char catch and release (on TRIBUTARIES ONLY), Sept 1-May 31"
- Line 166 (page key): "✱ Includes tributaries"

The tributary wording:
- Printed p.4 (PDF page 6), lines 29-34: "Tributaries: when all regulations cited apply to both the named body of
  water and its tributaries, an asterisk () is placed in the first column. When only some regulations apply to the
  tributaries then a asterisk is placed after the relevant regulation cited in this column."
- PDF page 3, lines 52-56: "Regulations on Tributaries: If the symbol is listed next to a lake or stream listed in
  the Water-Specific Regulations Tables, then those regulations also apply to any tributary streams that flow into
  that lake or stream (see page 4)."

The word "Hotnarko" is printed nowhere in either repo copy of the book (all 88 pages searched).

## What the app answers today
Hotnarko River (`gnis:24591`) reads **closed all year**. In the built bundle (`data/generated/bundle/bundle.sqlite`,
LATEST `r-b533cb47afd5`) all 30 Hotnarko sections carry Atnarko rule `atnarko_bella_coola_rivers.r2` ("No fishing —
between Atnarko Park campsite boundary signs and the South Atnarko River confluence; …", all year, `closure_grade`
full) via `trib`, with r3, r4, r9, r10, r12, r13; every reading of their key (7 of 7) in `verdicts.sqlite` is closed.

What makes it: `data/curated/regulations/synopsis/region-5.json`, entry
`r5:atnarko_bella_coola_rivers_includes_tributaries_except_burnt@5-11+5-6+5-8`: `includes_tributaries: true`
(the global ✱); r2's own value is `null`, so it inherits the walk (AGENTS rule 9, RULINGS T2); its
`tributary_excludes` hold only `gnis:17209` (the Atnarko itself), `gnis:2100` Burnt Bridge, `gnis:22290` Hunlen and
`gnis:1914` Young Creek. The walk is `pipeline/atlas/reach/tributaries.py`. The test cited by T8,
`pipeline/tests/test_placement_rulings.py::test_the_atnarko_excepts_its_three_waters_on_every_walking_rule`, pins
those three waters only; nothing pins a Hotnarko exception.

## Reading (mine, for the owner to rule)
The app is right; T8's example is wrong. The row carries the global ✱ ("all regulations cited apply to both the
named body of water and its tributaries"), and its only printed exception is upper Burnt Bridge, upper Hunlen and
upper Young Creek. The Hotnarko is not named anywhere in the book, so it stays a tributary under the all-year
"No Fishing" stretch, which is exactly T8's rule ("closed like any other tributaries, unless the book excepts them").
The example's wording came in with the first RULINGS.md (`c61fa18c1`, 2026-10-08, a summary of earlier rulings),
not from a printed exception; neither the data nor the cited test ever excepted the Hotnarko.

## Work (after the owner's answer)
- If the app is right: correct T8's example in `pipeline/docs/RULINGS.md` (for instance "Atnarko r2 closes the
  Hotnarko; the book excepts only upper Burnt Bridge, Hunlen and Young Creeks"), and tick question 4 in SUMMARY.md.
- If the example is right: the owner's words name the source of the exception; add `gnis:24591` to the walking
  rules' `tributary_excludes` (A2 backup, a reviewed change) and pin it in the test.

## Acceptance
The owner's answer is recorded here and in SUMMARY.md; RULINGS T8 and the app agree; `node app/tools/check-tickets.mjs`
passes. Size: S. Model: Opus.
