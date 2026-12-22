# T1651 — A plain link opens the Map of a river the Map calls "one part"

Status: OPEN — found by the staging smoke on v1.1.0-rc.1

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1651 | A plain link opens the Map of a river the Map calls "one part" | OPEN | — | fix, test |

Release: next release
Affects: app and website, 1.1.0 rc1

Source: the Mac chat, 2026-12-22: `/?regs=gnis:3062` (Vedder River) on staging.

## What happens
T1140 (the owner, 2026-12-16: "B: first part + list") sends a plain link to a water of several parts to its Map, with the list of
parts open. The Vedder lands there too, and the Map says "This river is one part", with no list.

The release holds two Vedder parts, the river and a 226 m piece at Vedder Crossing, with the same rules (one `akey`, `grp` and
`run`). The Map joins such parts (`core/waterNav.ts`). The link counts them before joining (`liveParts` in `ui/place.ts`, used by
`resolveStartLink` and `plainLandsOnMap`). No rule shown is wrong.

## To build
The link counts parts as the Map lists them, so a river of one listed part opens its Rules. One reading of "how many parts" for
the web's start link, the phone's app link and the Map. Not decided here: parts the Map splits only on live salmon.

## Tests
A water of two parts with one `grp` and `run` opens its Rules from a plain link; one with two rule sets still opens its Map.
