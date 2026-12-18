# T1632 — Search lists the "Where rules change" spots below the waters

Status: DONE — fc62dbc26; the group comes after the waters, also when the waters were found by a close spelling

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1632 | Search lists the "Where rules change" spots below the waters | DONE | fc62dbc26 | — |

Affects: both apps

Source: owner 2026-12-17, verbatim: "In search where rules change should show up below the waterbodies. New item for
1.0.1". The next release became 1.1.0 the same day (owner: "No we can make next release 1.1.0"), so it ships there.

## Cause
`resultGroups` (`app/packages/ui/src/search.ts`) put the "Where rules change" group above the waters when the waters
were found only by a close spelling (T927's ranking).

## Fix
The group always comes after the waters. No new words and no new look: the same group in a new place. Web and phone
both draw from `resultGroups`. `packages/ui/src/search.test.ts` pins the whole group order and titles for the
close-spelling case.

## Not checked
No before and after picture (the cloud thread that built it could not reach staging). The look is a line of the
phone pass: search a close misspelling of a water that has a rule-change spot; the spots list after the waters.
