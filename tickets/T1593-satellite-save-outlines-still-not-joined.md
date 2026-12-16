# T1593 — Satellite save: 46 streams' outlines still cannot be joined after T1592

Status: OPEN — join fixed in 1.0.1 (sweep: 0 throws of 12,147); left (owner): the 441 line-read failures are a data gap (Result below)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1593 | Satellite save: 46 streams' outlines still not joined after T1592 | OPEN | | rc.6: fix + sweep 0 throws |

Source: T1592 follow-up (0.12.0 release chat C6, 2026-12-15). After the T1592 fix (1 cm grid, 5d7c2d993, in rc.5) a sweep of
`corridorShape` over every stream water of release r-cfb8e97ccdb7 (lines from atlas deb54c0d7e11b146.d546f3356598, as the
app reads them through `corridorLinesFrom`):

- 12,147 stream waters; 11,660 join; **46 still throw** (the save window then never offers Download), 32 with
  "Unable to complete output ring", 14 with "Unable to find segment … in SweepLine tree".
- **441 failed at the line read**, before the outline: "corridor: 1 of 2 sections were not in the atlas tiles read (…)".
  The sweep takes each water's sections and box from the release's core/geo databases; whether the app hits this too is
  NOT checked (it may be the sweep's box, not the app).
- Before the fix, Burbridge Creek's outline never finished (100 % CPU for over 2 h in the sweep): rc.4's save window hangs
  there. With the fix it joins in about 3 s. So the old code can hang as well as throw.

## The 46 (name, line count)
Attichika Creek (42), Bastille Creek (12), Big Creek (50), Black Creek (44), Blackwater Creek (20), Caribou Creek (10), Chesterfield Creek (17), Coles Creek (74), Cooper Creek (45), Cross Creek (3), East Canoe Creek (3), Eastman Creek (5), Eightythree Creek (94), Etches Creek (3), Five Mile Creek (14), Flack Creek (5), Frasergold Creek (5), Frypan Creek (6), Galbraith Creek (7), Grewatsch Creek (14), Ground Birch Creek (17), Hart Creek (1), Horsehoof Creek (28), Hurley River (18), Impa Creek (4), Jack Stone Creek (50), Ketcham Creek (16), Kushya River (33), Kyklo Creek (154), Lames Creek (17), Little Muddy Creek (24), Little Oyster River (13), Lone Spoon Creek (6), Nahlouza Creek (22), Patry Creek (28), Paupo Creek (2), Slim Creek (36), South Dawson Creek (3), Sowchea Creek (52), Stenstrom Creek (10), Tsaybahe Creek (9), Tsilcoh River (47), Tyaughton Creek (15), Ward Creek (4), Winfield Creek (5), Youngs Creek (35)

## Work
1. Reproduce two of each kind in core unit tests (frozen fixtures, W46 anchors). polygon-clipping is fragile on
   near-degenerate input; options: drop zero-length and repeated points before the capsules, union in a sturdier order
   or library (app/deps.md), a coarser grid only where needed. A join failure is still reported, never an empty outline.
2. The 441 read failures: check one on the phone (does the save window open?); fix the app or the sweep.
3. Sweep again: 0 throws, every hang gone (time each water).

## Result (2026-12-16, lane B of 1.0.1)

- Cause: ONE `pc.union` over every capsule at once. The 46 reproduced exactly (same 46 names) by reading each water's lines from
  atlas deb54c0d7e11b146.d546f3356598 and its sections/box from core + geo (same reader the app uses). Unioning two pieces at a
  time (halves first), dropping repeated points, joined all 46 on the same 1 cm grid. Kept as a safety: a throw retries on a
  0.1 m, then a 1 m grid before it is reported (never an empty outline).
- Sweep after the fix: 12,147 stream waters, 0 throws, slowest outline 289 ms (Burbridge Creek joins, 7 sections).
- Tests: `app/packages/core/src/corridorJoin.test.ts` + `corridorJoin.fixtures.json` (Hart Creek 15343, Paupo, Etches, Cross):
  all 4 fail on the old code, pass on the new.
- The 441 read failures are NOT the sweep's box: widening the box by 0.01 deg changes nothing. Wilkin Creek's section 132939 is
  listed by the water (item_section) but has no feature in the atlas z12 tile at its own point (its sibling 132938 does). The
  app lists the same sections and reads the same tiles, so it refuses these 441 by name too. Needs a data decision (atlas gap
  or sections outside BC), not an app change: saving short is forbidden (W46). Not checked on a phone.
