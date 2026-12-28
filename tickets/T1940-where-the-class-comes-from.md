# T1940 — A closed line says where a creek's class comes from

Status: IN PROGRESS — built; it shows with the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1940 | A closed line says where a creek's class comes from | IN PROGRESS | — | the data build, then a look on a phone |

Release: this release
Affects: both apps, data

Source: the owner's answer to q-words-97 (2026-12-24), after T1876.

## Built

- Under the Classified Waters Licence (or on the class box, where this angler needs no such licence) a closed line, "Where
  the class comes from". A tap opens the words and "Source  B.C. fishing law, Schedule A ↗".
- The words, by the page: "The book’s line for this creek has no class. B.C.’s law counts creeks and rivers that flow into
  a classified river." ("this river" on a river's page). A name that is neither, and a stream above such a creek, say the
  name: "The book’s line for Endako River has no class. …". The Thompson's and Deena Creek's
  streams with no line of their own, and McKinley Creek: "The book does not say it for this creek. B.C.’s law does."
  ("these creeks" where the stream has no name). Bighorn Creek shows nothing: its row says "see Wigwam River".
- Read from the release's `cw-through` tables `law_note` and `section_law` (T1876). A release without them shows nothing.
- It shows on the days the class holds, like the licence row it stands under.

## Why the class was missing at the top

The top line ("Class II water · Classified Waters Licence") reads the classes the data puts on the water. For these creeks
the data had only the note "may need" (T973), so the top had nothing to say. T1876 gives them the class plainly, and the top
line follows. Tried on the invented test world with a classified river and a silent creek: the creek's top says the class
on every day of the year, and the closed line opens in season.

## Found on the way

The export stopped on the new field `law`: it refuses a field that it has no words for, and only a data build runs that. The
Mac's build would have stopped there. The words are in, and `test_licensing_model.py` now asks it of every field, with no build.

## Owner

- [x] 2026-12-24 — q-words-97: "a" (a closed line, a tap opens it). Note: "Why does this creek not have a cw license badge at
  top?? That is bad... "
