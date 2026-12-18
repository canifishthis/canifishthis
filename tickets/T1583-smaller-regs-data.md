# T1583 — Regulation data smaller on the phone (50.2 MB, zips to 17.9 MB)

Status: POSTPONED — owner 2026-12-14: "Ticket it but don't do it now needs access speed tests too."

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1583 | Regulation data smaller on the phone: four format wins, with access speed tests | POSTPONED | — | owner says when; then a lane (W69 review) |

Release: future
Affects: data, mobile app

Source: T1576. The owner, verbatim, on his Offline maps page (Regulations 50.2 MB): "Maybe we could look for other easy
wins in the regulation data? Should be smaller then 50 maybe?" Measured on release r-cfb8e97ccdb7 (`data/release/`):
the 40 files a phone keeps are 50.2 MB stored unzipped and 17.9 MB zipped; the SQLite files have no free pages.

## The four wins found (estimates; each to be measured)
| file | on the phone | why | the change | saves |
|---|---|---|---|---|
| `regs-sid` | 6.85 MB | `section_akey` / `section_place`: 478 fixed blocks of 8 / 4 KB, mostly repeats (zips to 1.26) | each block zipped; a lookup unzips its one block | ~5 MB |
| `.bin` files (paint, salmon, access, access-tags, method, flow-*, water-facts) | ~13 MB | stored unzipped | kept zipped, unzipped when read (check each file's read pattern first) | ~8 MB |
| `cw-through` | 2.24 MB | `cw_year`: 15 rows of JSON repeated year to year (zips to 0.08) | the JSON zipped (as `packages/data/src/regs/blob.ts` already does) | ~2 MB |
| `conditions` | 3.42 MB | `section_gauge`: 114,207 rows repeating `station` (421 kinds) and `trust` (3 kinds) as text | number codes and a station table | ~1.5-2 MB |

Not offered: `water` (8.54 MB) is tight; compacting changes nothing (no free pages). Downloads stay the same size
(already zipped in transit).

## Work (when the owner says)
1. Access speed tests FIRST (owner): time each changed read on the phone before and after (the test bed's speed bench
   and the read paths' own timings: a regs page open, a map tap's section lookup, Conditions' gauge link, salmon,
   paint), on the same build and emulator; within the speed report's 10 % margin or the owner decides.
2. Each format change in the pipeline and the app together, with a format version bump; two-sided tests that every
   answer is the same (the regs oracles, `fixtures/golden/`), W46 (a failed unzip is shown and reported).
3. W69: it changes how the angler's answers are read: a second review, one round.
