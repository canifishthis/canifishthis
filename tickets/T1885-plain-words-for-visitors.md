# T1885 — A closure for visitors is said in plain words

Status: IN PROGRESS — built; it needs the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1885 | A closure for visitors is said in plain words | IN PROGRESS | — | the data build |

Release: this release
Affects: both apps, data

Source: q-words-79 (findings page, 2026-12-24). The Licence tab said "Angling closed to non-guided non-resident aliens". 307
named waters have such a line, all in Region 6.

## Owner
- [x] 2026-12-24 — q-words-79, shown "People from outside Canada may not fish here on Saturdays and Sundays, Sep 1–Oct 31, without
  a licensed guide." and that closed days also say "applies today" → "a" (Yes, use the plain line)

## Built
- The rule's label (`labels.py VISITORS_CLOSED`, `_visitors_closed`): the weekdays, then the dates, inside the sentence. Only for
  "non-guided non-resident aliens"; every other closure to some anglers keeps its words. The book's own words stay under "Source".
- The Licence tab's line, "all year" where the book prints it (`licence.py alien_line`).
- "(applies today)" on a day the closure holds, on Keep and Licence: the words the stamp's dates already use.
- The glossary's "Guided / non-guided angler" says the same.
- Tests: `test_answers_licence_alien_closures.py`, `test_licensing_model.py`, `licence.test.ts`, `caveats.test.ts`,
  `t800.release.test.ts`.
