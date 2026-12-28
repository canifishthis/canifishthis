# T1804 — show why a line is where it is: the evidence behind each split, in the app

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1804 | show why a line is where it is: the evidence behind each split, in the app | OPEN | — | the evidence is collected for all 508 cuts (2026-12-23, kept outside the repo); next its shape in the data, then the owner picks a look |

Release: future
Affects: both apps, data

Source: owner 2026-12-22 (findings page thread), after five cards that showed a map, the exact words of the sources, and what speaks against a line.
Verbatim: "the evidence is very cool for these. i like it so much that maybe we should have a way to access it in this format in the
app? could we think about that. then agents should try to compile the evidence better maybe for all items? thoughts? aybe it is a
future thing to do and we should just save the ones we have done it for now and add a ticket? idk." Then: "maybe tonight before bed
we could start it to use the as a token sink?", and "make sure it is compiled as why it was the selected point and alternatives to the
location if any exist".

## Work
1. **Collect** (files only, no data change): for each of the 508 cuts in `data/curated/waters/cuts.json`, the book's words, why the point
   was selected, the sources with exact words and link, what speaks against it, the alternatives, how it was measured, how sure. "Cannot
   tell" is an answer. Closures first. A point that does not fit gets a second check, then goes to the owner as a question.
2. **Keep it with the cut.** Today it is free text in the cut's `_note` (Cranberry River falls is the model). The app needs fields it can
   read: decide the shape once the collection shows what most cuts have, with a check that every source has its words and its link.
3. **Ship it** as its own release file, read only when it is opened, so that nobody downloads it at the start.
4. **Show it:** the end of a closed or special stretch opens "why this line is here": a small map drawn from the points, the exact words,
   the links, the other places it could be, and what we are not sure of. The look is the owner's pick from 2 to 4 options (AGENTS 34d).

## Limits
- Our own maps, short quotes and links only. Photos and pages of old reports stay out until their rights are checked.
- The owner's words in a note are not shown to anglers without his yes.
- A cut with no evidence says so. A screen never claims a fact that its data lacks.

## Acceptance
Every closure cut has a record or says "no source found"; a test refuses a source without words or link; the owner has picked the look; the app shows
one closure's evidence offline after it was opened once.

Depends: —. Size: L. Owner: yes (the look, and which texts anglers may read). Default: collect only; nothing in the app before he picks.
