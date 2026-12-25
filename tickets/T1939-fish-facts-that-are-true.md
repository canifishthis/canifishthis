# T1939 — Facts: runs reach the sea, no made-up dates, released fish left out, falls by their name, camping only in the park

Status: IN PROGRESS — built, its pull request is next, then the 1.1.0 data build and one new run feed

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1939 | Facts: runs reach the sea, no made-up dates, released fish left out, falls by their name, camping only in the park | IN PROGRESS | — | the pull request, a new fetch of the fish records, the data build, one new run feed |

Release: this release
Affects: both apps

Source: the bug hunt, round 51 (r51-facts-1 to -5).

## What was wrong, and what changes
1. **No steelhead run at the river's mouth** (r51-facts-3). The run base dropped every section that the map tiles do not draw, and tidal pieces are
   not drawn (T166). So the lowest part of the Fraser, Skeena, Pitt, Somass, Nanaimo and Campbell had no run. `runtiming/feed/base.py`: a tidal
   section takes the place of the nearest drawn section above it, and is marked (`td`). `bind.py`: runs pass it; no run spawns there and no DFO survey binds it. A base from before is made again.
2. **"1995" that is no year** (r51-facts-1). 9,869 records have the date 1995-01-01, the day the old paper files were typed in. 8,771 of them name no
   year; 487 name 1995. The date now says "no year known" (`species.py`, `NO_DATE`). January 1 of 1993 (3,288) and 1994 (3,725) name reports of
   their own time, so they stay. A true report of January 1, 1995 loses its year.
3. **Released fish** (r51-facts-2). A record whose only paper is a list of released fish is not a fish somebody saw. `SOURCE_REF` is now fetched
   and read (`is_release`); a record with one other paper stays. **An older fetch lacks that column, and the build stops and says how to fetch.**
4. **Camping** (r51-facts-4). `park_camping` is now true (in the park), false (only near it) or empty. In = 1 % of a lake, or 100 m of a stream (our
   numbers). Near says "Near a BC Park with camping". Buntzen Lake loses the line: Indian Arm Park's camping is on the sea side.
5. **Falls called rapids** (r51-facts-5). An obstacle is what its own name says (23 named falls were typed "Rapids"; Goat River Rapids and
   White Mud Rapids were typed "Falls", so it works both ways). "Pool, Falls of the" reads "Falls of the Pool".

## The park's name, in a small file of its own
- The words are "Near <park>, which has camping", as on his card. The app 1.0.0 refuses `water-facts` with a new table, but passes over a file it does
  not know. So the names ship as `water-parks` (table `park_near`: one name per water that is only near a park with camping). It breaks "a single
  release file" (2026-11-30) on purpose: the table moves into `water-facts` once 1.0.0 is no longer served.
- The name is BC Parks' own. "Say Nuth Khaw Yum Park [a.k.a. Indian Arm Park]" reads "Say Nuth Khaw Yum Park (Indian Arm Park)". Of two parks, the
  first by name. A release without the file says "Near a BC Park with camping".
- Each app version's reads are recorded (`app_reads.json`), so this needs the version 1.1.0 and its row in the same branch.

## Before and after the data build (the Mac)
- Before: `PYTHONPATH=. .venv/bin/python data/fetch_data.py --layers fish_observations` (the new column).
- The new file no longer matches `data/source/pins.json` (382,527 rows, sha256 8c84e7ae…). Check the row count, then pin it by
  `docs/runbooks/refresh-sources.md`: an upload, so Dawson's step. A release is built from the pinned file, not from an unpinned one.
- After, with the run feed made again (`feeds-runtiming`): line 32 of `tickets/T1600-files/cloud-mac-checks.md`.

## Checked
- `pipeline/tests/test_t1939_runs_reach_the_sea.py`, `test_water_facts_{access,barriers,species}.py`, `infoCard.test.ts`.
- Counts are from the Province's open fish records, December 24. Not checked here: the real build.

## Owner
- [x] 2026-12-25 — The five facts bugs of round 51: "Yes, fix all 5".
- [x] 2026-12-25 — The words "Near a BC Park with camping", without the park's name: "Yes, without the name for now"; and in his own words, in the
  same minute: "We want name in 1.1.0". So the name comes now.
