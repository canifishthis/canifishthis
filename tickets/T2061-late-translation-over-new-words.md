# T2061 — A late translation never covers the new rule or price

Status: IN PROGRESS — built on fix/T2036-visit-weather

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2061 | A late translation never covers the new rule or price | IN PROGRESS | — | the merge |

Release: this release
Affects: web app

Source: bug hunt round 114 (T2034 tried whole with Google's own translator), r114-translated-1 and -2. What T2034 left over.

## What was wrong
- On a page the browser translated, a person taps twice before the translator has answered the first tap. Its late answer went over the right words
  and stayed: Vedder River on May 1 said "One hook, lure or fly" (right: one fly), a licence $62.87 (right: $91.44).
- In the glossary list an explanation could no longer be selected and copied (from T2034 itself; never live).

## Owner
- [x] 2026-12-26 — T2034's answer covers it: "Yes, fix it now" to "Fix old rules shown when a browser translates the website?"

## What it does now
- `textPieces.web.ts`: while the page is translated (`translated-ltr` or `translated-rtl` on `html`), an element belongs to its words. Other words get
  another element, so a late answer lands in one that is gone. A page nobody translates is drawn as before.
- `GlossaryPage.tsx`: the explanation's pieces say `selectable` themselves.

## Acceptance
- "(T2061)" in `textPieces.test.tsx` (with a control that sees the fault) and `Menu.test.tsx`.
- Google's own translator in Chrome (French, its answer held back 0.4 s, taps 0.1 to 0.35 s apart): the licence was right 9 of 9 times, Vedder
  River on May 1 right 4 of 4.
