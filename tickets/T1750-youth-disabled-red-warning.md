# T1750 — A water closed to adults said so far below "Open", in grey

Status: IN PROGRESS — built, and Dawson picked the look; waits to merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1750 | Youth/Disabled Accompanied Waters: a red warning under "Open" | IN PROGRESS | — | the PR |

Release: this release
Affects: both apps

Source: the regulations audit, card `r3-hamilton` on the findings page.

## What was wrong
The book, page 4: "A person must not angle in a Youth/Disabled Accompanied Water unless the person is an authorized angler or a
companion to an authorized angler." On such a water (Hamilton Lake on June 1, Dorothy Lake all year) the page says "Open", then lists
every fish with its limit, and only below that list a grey note "Closed to some anglers".

## What was built
- The note is red, and stands under the year bar, above the fish list. Its words are the same.
- Only a closure to an age does this: the rule's stored `closed_to.age` (19 rules in the book, all of them Youth/Disabled
  Accompanied Waters). The 15 rules about non-resident anglers without a guide (Skeena, Bulkley, Babine) keep the quiet note.
- "Open" stays: it is right for the people who may fish there.
- The website's water pages already say the note above the fish.
- No data build is needed.

## Owner
- [x] 2026-12-22 — "Should the “Closed to some anglers” note be a red warning on every Youth/Disabled water?" → "Yes, a red warning"
  (option picked on the findings page, 2026-12-22; it said: "“Open” stays for the people who may fish there. You see the new look first.")
- [x] 2026-12-22 — "Where should the red warning stand, and what should it say?" → "A: under “Open”, “Closed to some anglers”: You see it
  before the limits. The next line says who." (option picked on the findings page, from four pictures, 2026-12-22)
