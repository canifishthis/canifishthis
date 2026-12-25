# T1986 — Lakes called by a stocking number show their real name

Status: IN PROGRESS — built on the joined data branch of 1.1.0; it shows with the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1986 | Lakes called by a stocking number show their real name | IN PROGRESS | — | the one data build of 1.1.0, then a look at Stoney Lake |

Release: this release
Affects: both apps, data

Source: bug hunt round 85, card isbug-r85-ruled-2 of the All findings page. Earlier: T926.

## What was wrong
Stoney Lake was called "Lake 2518", and its page never said Stoney Lake. T926 took a number for no name, but "Lake" before it made it one.

## Owner
- [x] 2026-11-20 — "Never show a number name (Recommended)" (T926); 2026-11-19: "number lakes like that are fine but something like lake #265
  or whatever is bad"
- [x] 2026-12-25 — "yes" on isbug-r85-ruled-2: "The real name stands on the page. Search still finds the number. An old link still opens the lake."

## What it does now
| was | now | | was | now |
|---|---|---|---|---|
| Lake 2518 | Stoney Lake | | Lake #2084 | Little Blue |
| Lake #5458 | Lake in the Gap | | Lake #3225 | Laluwissin Lake |
| Lake #1220 | Tasha Lake | | Lake #1480 | Little Angus Horne |
| Lake #1170 | Little Mildred | | Lake #941 | Twin Lake #1 |
| Lake #2174 | Lower Second | | Lake No.1 | Little Harmon |
| Lake #954 | Wineholt Lake | | | |

- The names are the records' own, marked `display` in `name_variants.json`. "Unnamed 3-20" keeps its number:
  one stocking record says Upper Richmond Lake, and no outside source proves it (`stocking/matches.json`).
- The rule in `show_lettered_names` now also counts "Lake 2518", "LK# 2084" and "Lake No.1" as numbers, so a new one can't
  slip in. A record's "UNNAMED RUTHERFORD #5" is never shown instead of a number.
- The number stays a search name, and the matcher's keys do not change.
- The website's address stays (`/water/lake-2518`), as for every renamed water (`slug.ts`), so an old link opens the lake.
- "Also called" (T1923) no longer lists these names; Laluwissin Lake is also called Ruddock Lake.
- About 14 lakes have only a number, and keep it.

## Checked
Tests, and the mini release, which does not change. A second review (W69) ran the search index on the release's names: the number and the
name both find the lake first. Not checked: the real atlas. After the data build, look at the 11 names in the table, and search "2518" and
"stoney lake". `shown_name_report.json` lists only names the rule changed after the marked ones: read any new line.
It needs the full atlas build: `pipeline.atlas.sidecars` alone on an old atlas does not read `display`.
