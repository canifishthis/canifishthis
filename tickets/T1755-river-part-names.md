# T1755 — River places named in our own short code are written out

Status: IN PROGRESS — built; waits for the Mac's atlas and data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1755 | River part names in full words | IN PROGRESS | — | the Mac's atlas and data build, merge |

Release: this release
Affects: data

Source: `fix-rules-2` on the findings page: "Some river parts have a name in our own short code" ("main logging road bridge ~2.4km d/s Chehalis
Lk").

## What was built
31 labels in `cuts.json`, words only: no cut moved, no id changed. "~200m up of Quinsam" is "about 200 m upstream of the Quinsam River"; "d/s" and
"u/s" are "downstream of" or "below", "upstream of" or "above"; "Ck", "Lk", "Rd", "FSR", "confl" are whole words; "IPP" is "power plant". Each
cut's `_note` keeps its old name. The falls on Moffat Creek are "Moffat Falls", their own name.

A label with these signs names no place in a rule's words (`place_names._SHORTHAND`), so some rules say their place now where they did not.

## Mac check
Labels of 31 places change, and rule lines that end at them; no answer and no line on the map. Look at the Chehalis River and the Kootenay
River above Koocanusa.

## Owner
- [x] 2026-12-22 — Is this a bug (`isbug-fix-rules-2`)? → yes
- [x] 2026-12-23 — "Are these names OK?" (all 31 listed, `q-words-62`) → "Yes, use all of them :: The names read like a sentence."
