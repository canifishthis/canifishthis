# T1125 — One-bank closures (T1029): the leftovers

Status: OPEN — 1.0.1 (owner 2026-12-15, T1599: small leftovers, "split"). Item 4 is struck for MapLibre (the phone is Mapbox only); its device walk stays.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1125 | One-bank closures (T1029): a bank place that cannot be drawn, creeks with no side read, tests, the device walk | OPEN — 1.0.1 |  | 1.0.1: the device walk on Android and iPhone (4); the polygon bank-edge stripe (6) |

Release: this release
Affects: both apps

Source: the 0.9.1 chat's T1029 lane (PR #112, look A, merged 2026-11-25), sent to the planning chat 02:12. Not
checked by the planning chat. Related: T1029, T1074 (rule 28 and runtime map layers).

1. The Nakina bank place is dormant (no chain of its own) and draws no cue; nothing on the map says a one-bank rule
   exists there. Decide what the map and the page say for a bank place that cannot be drawn.
   Read 2026-12-17 (cloud-b4, staging r-b533cb47afd5): it IS placed (`bk` on one section) and has its own chain, but
   DFO's page prints no rules for it (`d: 1`), so the app drops it (`pickSalmon`). Drawn anyway, its own chain reads
   "closed" (not listed = closed) and the north half paints red with closed dashes: a wrong answer, never shipped.
   Options shot on the web (staging data): A today (nothing; the feed brings the stripe and the line back the day DFO
   prints a rule, pinned in `salmonBank.test.ts`); B a one-side line "No DFO rules for this bank today" (no map mark).
   ANSWERED 2026-12-17: "A: show nothing (today)" — as built; B's prototype dropped.
2. A creek whose side could not be read is kept and printed with a `!!` line. Whether such a creek is shown closed
   or open is a proposal. ANSWERED 2026-11-27 (T1029): keep it closed, and the build warns when one first appears.
3. ~~The CLI print and the `report.json` lines have no test.~~ DONE 2026-12-17 (cloud-b4): the reach run's print and its
   report.json `dfo_one_bank` are one function, `reach.dfo_salmon.report_one_bank`, pinned whole by
   `test_t1029_one_bank_tribs.py::test_the_reach_run_prints_the_tally_and_writes_it_into_report_json` (read back by the
   release's check).
4. ~~Not verified: MapLibre Native's `line-gap-width` on a device~~ (stale: the phone is Mapbox only, T1433; struck 2026-12-15, T1599). The device walk on Android and iPhone stays (look A was checked as built = shot on the web renderer).
5. A previous lane had left 28 `data/` symlinks pointing into the main checkout's data (removed, nothing written
   there). The lane brief says: no symlink into the main checkout's `data/`; T1112's setup command is the only way
   in.
6. Carried from T1029 (one-bank stripe), Q4: a one-bank stretch drawn as a polygon takes the stripe "Along the bank edge" (owner's answer). Designed, not built. Rule: the polygon's OUTER ring, split where the route's two ends meet it; the arc on the bank's side of the drawn route (`bank_side` +1/-1); minus where it touches another water polygon; minus the end caps (segments within 35 degrees of square to the route); islands never striped; a new `bank_edge` tile layer plus one runtime layer. No one-bank place sits on a polygon reach in today's data: build it when the bundle log first prints `polygon_reach`. Full text: tickets/archive/closed-2026.tar.gz:T1029-one-bank-stripe.md (and T1029-files/looks-and-questions.md). The device walk is item 4.

Acceptance: 1 and 2 answered by the owner from pictures and built; 3 tested; 4 a device picture per platform.
Severity: medium (2 can show a closed bank as open or the reverse; count unknown). Release: 0.9.2. Model: Opus for
1–2, Sonnet for 3–4. Size: M. Owner: yes (item 1; item 2 answered 2026-11-27).

## Owner

- [x] 2026-11-25 — Pick, from pictures, what the map says for a bank place that cannot be drawn (Nakina). Asked 2026-12-17 (cloud-b4) → "A: show nothing (today)" (2026-12-17, card pick)
- [x] 2026-11-25 — Creeks whose side could not be read → "keep it closed (for trib rules i assume) but one thing to note we should add a thing that warns us if this is ever a thing" (2026-11-27, T1029)
