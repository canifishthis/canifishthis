# T1936 — The Conditions map names the river from the first moment

Status: IN PROGRESS — built 2026-12-25

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1936 | The Conditions map names the river from the first moment | IN PROGRESS | fix(T1936) | merge |

Release: this release
Affects: both apps

Source: found while T1934 was tried. A map opened by a link, a kept place or a reload with its middle outside B.C. or in the sea said "No
watershed group is on the map", with the Similkameen on its top half. Until the first move the app asked about the middle point only.

## Owner

- [x] 2026-12-25 — q-words-106, "Fix this?" → **"Yes, fix it"** (the findings page). The card: "The first thing on the screen must be true."

## What changed
- `startBounds` (`ui/src/basin.ts`) works out the bounds a map starts with from its camera and its size, on both apps. The covered parts are taken off as
  in T1934. After the first move the map's own bounds are used, as before.

## Test on the Mac
None of its own; the look of T1934 covers it.
