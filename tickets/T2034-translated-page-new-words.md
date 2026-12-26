# T2034 — A page the browser translated shows the new rule, not the old one

Status: IN PROGRESS — built on fix/T2034-translated-page

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2034 | A page the browser translated shows the new rule, not the old one | IN PROGRESS | — | the merge |

Release: this release
Affects: web app

Source: bug hunt round 107, r107-translate-1 to -4 (one cause). Live in 1.0.0.

## What was wrong
A visitor lets the browser translate the website. After that, some words did not change any more:
- "From outside Canada" kept the B.C. resident's price: $41.15 a year, not $91.44.
- Vedder River, May 2 (fly fishing only): Gear still allowed a lure and a weight up to 1 kg.
- The big line under Conditions, and the reason in the closed box, kept the old answer.

A translator takes each text out of the page and puts its own in. Where an element holds several pieces of text, React keeps hold of each piece and
writes the new words into the one that is gone. If it must take such a piece away, the page stops ("This water hit a problem").

## Owner
- [x] 2026-12-26 — chose "Yes, fix it now" on "Fix old rules shown when a browser translates the website?" The card: "One fix for the licence price
  and the gear lines. It goes live with the next website update."

## What it does now
- `ui-native/src/textPieces.web.ts`, called by the app's one `Text`: words side by side are joined into one text; words beside something else get an
  element of their own. So React always writes over what is on the page. Translation keeps working. The phone app is not changed.
- A component that returns loose words wraps them in `Text` itself. Two did: `Terms` (`LicenceAnswer`) and
  `Marked` (`GlossaryPage`: a second search on a translated page lost the page). `tools/loose-text.test.ts` finds words written loose in the code; it
  cannot see a component that returns a name it was given.
- `MenuHost`: three loose spaces stood in the About page, outside any text. Taken out.
- No new words.

## Not in this ticket
- r107-translate-5: single words that a translator gets wrong ("release" becomes "version"). Other words are Dawson's to choose.

## Acceptance
- `textPieces.test.tsx`: a made-up translator, then new words, a piece that comes and one that goes.
- Google's own translator on the web build, French: the licence price for each kind of person; Vedder River on May 2.
