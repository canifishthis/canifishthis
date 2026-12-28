# T1883 — A part's name starts where its lowest stretch ends

Status: IN PROGRESS — built; it needs the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1883 | A part's name starts where its lowest stretch ends | IN PROGRESS | — | the data build |

Release: this release
Affects: data

Source: r42-along-4 (bug hunt, 2026-12-24): the Eve River's parts read "Mouth → South Main Bridge" and "km 21.2 → Source"; the
bridge is at km 12.4. The rules were right.

## Owner
- [x] 2026-12-24 — r42-along-4, shown the new name "South Main Bridge → Source" → yes

## Built
- The lower end of a part was read from the stretch whose TOP is lowest. The Eve's upper part holds a wide piece with no length on
  the main line at km 21.2, inside its own stretch from the bridge. Now the stretch that reaches lowest gives the end
  (`display/part.py _low_end`), as T1759 orders the parts.
- Every part of the release was compared: this one name changes, no other.
- Tests: `test_t1883_lower_end.py`. T1473 keeps Will Creek's "km 17.6 → km 17.6", which has another cause.
