"""THE FEED FORMATS: the one place a live feed's format string is typed (T556, AGENTS 40).

A feed is written by one program and read by another, in another language, at an UNVERSIONED key
(`feeds/dfo/index.json`, `feeds/inseason/matches.json`, …), and the reader refuses any format but its own. The string
was hand-copied on each side — `dfo-feed/3` in `regs/dfo_salmon/live.py`, the worker's `dfo/live.ts` and core
`salmonFeed.ts` — and a bump made on one side only broke staging once (2026-11-09: the pipeline published
`inseason-links/3` while the deployed worker still required /2).

Every Python writer reads its format from `FEED_FORMATS`; `python -m pipeline.tools.emit.feed_formats` writes
`app/packages/core/src/feedFormats.generated.ts`, which the app and the feeds worker read (`--check` in CI, `pnpm
check` and fast-fail). `scripts/check-format-pairs.py` refuses one of these strings typed as a literal anywhere else.
A bump is ONE edit here plus the emit; the deploy order is still the bumper's to think about. (T676 item 2) A bump of an
index feed also raises its `FEED_MIN_APP` (below) to the first app version that reads the new format, so an installed
app with the feed gate keeps its last capture and shows the update prompt instead of reading "no feed".
"""
from __future__ import annotations

#: key -> (format, who writes it -> who reads it). Keys are the generated TypeScript's names in snake_case.
FEEDS = {
    "dfo_feed": ("dfo-feed/3", "feeds/dfo/index.json: the feeds worker (dfo/live.ts) and regs/dfo_salmon/live.py write, "
                               "the app reads (core salmonFeed.ts)"),
    "dfo_pairs": ("dfo-pairs/1", "R2 private/feeds/dfo/pairs.json (T668): deliver/salmon_pairs.py writes through "
                                 "sync_inputs, the feeds worker reads it and carries it into feeds/dfo/index.json "
                                 "`pairs`, the app reads it there (core salmonFeed.ts)"),
    "dfo_notices": ("dfo-notices/2", "R2 private/feeds/dfo/notices.json (T1645): the approved DFO fishery notices the "
                                     "region pages leave out (curated dfo_salmon/notices.json); sync_inputs writes it, the "
                                     "feeds worker reads it (dfo/notices.ts); /2 adds the optional `closes`"),
    "dfo_state": ("dfo-state/1", "R2 private/feeds/dfo/state.json (T905): the feeds worker (dfo/live.ts) writes and "
                                 "reads back its own per-region bookkeeping (page hash, texts, fetch failures…), "
                                 "regs/dfo_salmon/live.py the same in <feed dir>.state.json beside its feed; never "
                                 "served, the app never reads it"),
    "inseason_feed": ("inseason-feed/1", "feeds/inseason/index.json: the feeds worker writes (inseason.ts), the app "
                                         "reads (core inseason.ts)"),
    "inseason_links": ("inseason-links/4", "feeds/inseason/matches.json: regs/inseason/publish.py writes, the feeds "
                                           "worker and the app read (core inseason.ts)"),
    "gauge_feed": ("gauge-feed/1", "feeds/live/: the feeds worker writes index.json, the "
                                   "station files and obs.json; the app reads (core gaugeFeed.ts)"),
    "river_lists": ("river-lists/1", "feeds/live/, the file index.json names under `rivers` (T2165): for stretches of river, the gauges and "
                                     "model points that answer their flow; the app reads (core riverLists.ts). Nothing writes it yet"),
    "river_points": ("river-points/1", "feeds/live/, the second file index.json names under `rivers` (T2165): what the model points of "
                                       "river-lists say today and ahead; the app reads (data feed/rivers.ts). Nothing writes it yet"),
    "riffle_run": ("riffle-run/1", "R2 private/feeds/riffle/latest.json (T2174): gauges/riffle/run.py writes our own river forecast, "
                                   "the feeds worker reads it (riffle.ts); never served"),
    "river_clarity": ("river-clarity/1", "feeds/live/, the file index.json names under `clarity` (T2178): how clear each stretch of river is, today and "
                                         "the days after; the app reads (core riverClarity.ts). The feeds worker writes it (T2179), off by default"),
    "clarity_places": ("clarity-places/1", "feeds/live/, the file index.json names under `clarity_places` (T2180): points along the stretches of "
                                           "river that river-clarity tells of; gauges/silt/run.py writes it to R2 private/feeds/clarity/, the app reads "
                                           "(core clarityPlaces.ts). The feeds worker does not publish it yet"),
    "clarity_run": ("clarity-run/1", "R2 private/feeds/clarity/latest.json (T2177): gauges/silt/run.py writes which river-clarity files it "
                                     "left beside it, last; the feeds worker reads it; never served"),
    "stocking_lakes": ("stocking-lakes/1", "R2 private/feeds/stocking/lakes.json (T200): stocking/matches.py writes "
                                           "it from the reviewed match file, the feeds worker reads it; never served"),
    "stocking_state": ("stocking-state/1", "R2 private/feeds/stocking/state.json (T200): the feeds worker (stocking.ts) "
                                           "writes and reads back every row of GoFishBC's list with the day it first saw "
                                           "it; never served"),
    "stocking_feed": ("stocking-feed/1", "feeds/stocking/index.json (T200): the feeds worker writes (stocking.ts), the app "
                                         "reads (core stocking.ts)"),
    "depth_charts": ("depth-charts/1", "charts/index.json (T1910): bathymetry/chart_files.py writes it with the files it "
                                       "names, the app reads (core depthCharts.ts)"),
    "runtiming_index": ("runtiming-index/1", "runtiming/index.json: runtiming/feed/build.py writes, the app reads "
                                             "(core runTiming.ts)"),
    "runtiming_runs": ("runtiming-runs/1", "runtiming/runs: runtiming/feed/build.py writes, the app reads"),
    "runtiming_paint": ("runtiming-paint/1", "runtiming/paint: runtiming/feed/build.py writes, the app reads"),
}

#: key -> the format string
FEED_FORMATS = {key: fmt for key, (fmt, _) in FEEDS.items()}

#: (T676 item 2, owner 2026-11-20: a per-feed minimum app version, not a versioned key) THE OLDEST APP THAT READS EACH
#: FEED INDEX's format, written into the index as `minAppVersion` by every writer of it (Python and the feeds worker).
#: An app that carries the gate (core `feedGate.ts`) and is older refuses the index, keeps its last capture and raises
#: the update prompt the release gate raises ("New data needs the latest app") — instead of reading "no feed".
#: "0.0.0": every app that carries the gate reads today's format. A FORMAT BUMP RAISES THIS to the first app version that
#: reads the new format, in the same edit (`test_feed_formats.py` pins the pairs, so a bump alone fails). An app older
#: than the gate ignores the field (the readers take extra keys), so a bump still strands those, as before.
#: Keys: the index feeds (the files under them are fetched from the index, verified, and never on their own).
FEED_MIN_APP = {
    "dfo_feed": "0.0.0",
    "inseason_feed": "0.0.0",
    "gauge_feed": "0.0.0",
    "stocking_feed": "0.0.0",
    "depth_charts": "0.0.0",
    "runtiming_index": "0.0.0",
}

#: (T905) the keys of a DFO region's own bookkeeping, kept in the `dfo_state` file and never in the published index
#: (regs/dfo_salmon/live.py and the worker's dfo/state.ts read this one list; AGENTS 40)
DFO_STATE_KEYS = ("sha256", "changed", "failures", "header", "unresolved", "texts", "site")  # T1518: site notices

#: (T1167, owner 2026-11-25 "2 weeks before to the end (Recommended)") how many days before the first day of the range an
#: in-season notice states in its own text ("No fishing July 30 to September 15") its banner shows, as upcoming. Read by
#: `pipeline.regs.inseason.matches.on` and core `inSeasonOn` (emitted; AGENTS 40); the shared case file
#: `app/packages/core/src/inseason-span.parity.json` pins the rule on both sides.
INSEASON_LEAD_DAYS = 14
