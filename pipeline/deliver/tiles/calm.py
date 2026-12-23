"""(T1241) A SIDE CHANNEL THAT ANSWERS LIKE ITS RIVER IS DRAWN ONLY FROM THE ZOOM ITS OWN MAGNITUDE EARNS, AT MOST z12 —
the braided river reads as one line zoomed out (owner 2026-11-26: "D: simplify the water itself", which includes C's
map calming; notes `braids-design` option A, `water-options` C), and a creek joining a braid still meets drawn water
(owner 2026-11-28: "This should be handled auto matically if you use magnitude to drop pieces since the braid will
have the magnitude of the feeder stream too").

WHAT IS CALM. A RUN of side-channel pieces (`export.is_side_channel_piece`, connected as `export.side_channel_run_zooms`
connects them: a run is drawn whole or not at all) is calm when it has a RIVER — the drawn main-flow stream pieces it
touches on the graph that carry its own FWA watershed code (the river a braid leaves and rejoins), or that river's own
polygon route (`Owners.kind`: a stream) — and every piece of the run and every piece of that river are:
  * ONE WATER: the same registry items and the same name (`Owners.items`, `Owners.label`): a channel with its own name,
    or a nameless channel beside a named river, is KEPT;
  * BOUND ALIKE (`signatures`): the same rules (entry, rule, reach or tributary), the same licensing placements and
    carried units, the same steelhead presence rows, the same DFO salmon places, the same tidal owner, outside B.C. or
    not, the same region home (`region_home.json`), and inside the same areas of the few kinds that reach an answer
    or the map's colour WITHOUT a rule binding (`ANSWER_AREA_KINDS`, read off the atlas's `StreamNode.in_areas`).
    Every fact the bundle builds a section's answer from comes from these, so a run bound like its river is answered
    like it on every fish, day, gear and licence.
A run with no river, a part that differs, or any one piece that differs, stays at its own zoom; so does a run with a
piece that CARRIES ITS OWN CLOSURE (`KEEP_CHANNELS_WITH_THEIR_OWN_CLOSURE`, the ticket's Work: "a channel that carries
... a closure ... is kept at every zoom"): a full closure (`bundle.rules.closure_grade`, the one closure predicate)
narrower than a region-wide zone rule (`own_closure`), or a closed DFO place. Read from the reach run and the corpus it
was cut from (each entry held to the run's `entry_digests`): no deliver output, so one build pass.

WHEN A CALM PIECE IS DRAWN (`calm_zoom`, `HIDE_BY_OWN_MAGNITUDE`). A side channel is drawn today with its whole run, from
the run's biggest piece's rung (`export.side_channel_run_zooms`); a calm piece is instead first drawn at the rung of its
OWN magnitude on the one ladder (`ladder.zoom_for_magnitude`, as any creek), at most `CALM_FROM_ZOOM`, never earlier
than before. FWA counts a channel's magnitude from the headwaters that flow into it, so the piece below a creek's
mouth carries at least the creek's (25,651 of 25,909 mouths on the 2026-11-28 atlas) and is drawn wherever the creek
is. The exceptions are big tributaries that also touch a magnitude-1 connector while their own line joins the main
stem (the Fort Nelson River on the Liard). `export.fill_zooms` still closes any hole inside one water after: a calm
piece that is the only link between two drawn runs of its water, or the only way on for its river, draws again.
This runs ON TOP of the same-answer test, never instead of it: a channel under its rung that answers otherwise
(999 lines at z11 on that atlas, 189 with their own closure) is drawn as before.

WHY THE TILES AND NOT THE STYLE. A feature that is not in a tile below its first zoom cannot be drawn, tapped,
highlighted, outlined, striped closed or labelled there (`stream_name` is merged from the written first zooms): one rule, on the
web, the phone and an offline map alike, with no app change. A style rule would need a per-section fact pushed into
some 25 paint expressions, a tap filter (a transparent feature is still under the finger) and the water copies.

WHY THE REACH RUN AND NOT THE BUNDLE. The tiles are built before the bundle (the bundle reads their polygons). The
flag is therefore cut from the BINDINGS the bundle is built from (identical inputs give the reader identical answers),
and the bundle build PROVES it against its own answers (`bundle.calm.check`: every calm piece is in its river's part,
or carries its river's whole answer key) and refuses a tile set that hides a channel answering otherwise — the fix is
a tile rebuild on the current reach run. A tile set from an older reach run that still passes hides nothing it should
not; the check names the run it was cut from.

`layers/calm.json` (`CALM_FILE`) lists every piece whose first zoom this raised, with the river piece it answers like
and the zoom it had: the bundle's proof and the counts read it. `atlas.meta.json` says how many (`calm`)."""
from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path
from typing import Callable, Iterable

#: THE ZOOM A SAME-ANSWER SIDE CHANNEL IS FIRST DRAWN AT (owner 2026-11-26, water option C: "not drawn until z12").
CALM_FROM_ZOOM = 12
#: (T1241, owner 2026-11-28: "This should be handled auto matically if you use magnitude to drop pieces since the braid
#: will have the magnitude of the feeder stream too") A calm piece is hidden only below the rung of its OWN magnitude
#: (`calm_zoom`), so a channel carrying a creek is drawn wherever the creek is. False hides every calm piece drawn
#: before `CALM_FROM_ZOOM` (as first built: 1,809 creek lines ended short of the river at z11).
HIDE_BY_OWN_MAGNITUDE = True
#: the tile layer file listing the pieces it raised (beside `undrawn.json`)
CALM_FILE = "calm.json"
#: (T1241, the ticket's Work: a channel carrying "a closure" is kept at every zoom; the main chat 2026-11-28) A run with
#: a piece bound by its OWN full closure is drawn at every zoom (`own_closure`). False hides it with its river too.
KEEP_CHANNELS_WITH_THEIR_OWN_CLOSURE = True
#: THE AREA KINDS A REGION-WIDE TABLE RULE IS WRITTEN OVER: a region (or zone), a group of management units, a basin cut
#: by a region (`area:basin:100-` within region 5: the Fraser's streams of Region 5). A closure written over one of these
#: (or over no area: the province) covers every stream of the region alike and singles no channel out (the spring stream
#: closures, the steelhead stream closure of Region 6); a closure naming a water, a park, a reserve, a WMA, a national
#: park, a permit land or a stretch does.
REGION_WIDE_AREA_KINDS = ("region", "mu_group", "basin")
#: THE AREA KINDS (`area:<kind>:<slug>`, `StreamNode.in_areas`) A PIECE'S ANSWER OR COLOUR READS WITHOUT A RULE BINDING:
#: national parks (a province-wide requirement stops there, `bundle.licensing.PROVINCE_EXCEPT_KINDS`) and land the
#: public may not enter or enters by permit (the `no_access` layer's two kinds: the map's fourth colour, the page's
#: banner). Every other area (parks, reserves, WMAs, regions, MU groups, watersheds) reaches the answer only through the
#: rules it binds, already in the signature: measured on the 2026-11-25 atlas, holding every area kept 1,890 runs
#: (2,602 pieces) the bundle answers exactly like their river.
ANSWER_AREA_KINDS = ("national_parks", "restricted_land_access", "no_access_waters", "permit_land_access")


def runs(graph, side: set[str]) -> list[list[str]]:
    """The connected runs of `side` (side-channel pieces), each sorted, in order of their lowest piece — the same
    connection `export.side_channel_run_zooms` draws a run whole by."""
    out, seen = [], set()
    for start in sorted(side):                       # DETERMINISM
        if start in seen:
            continue
        run, stack = [], [start]
        seen.add(start)
        while stack:
            u = stack.pop()
            run.append(u)
            for v in _neighbours(graph, u) & side:
                if v not in seen:
                    seen.add(v)
                    stack.append(v)
        out.append(sorted(run))
    return out


def _neighbours(graph, u: str) -> set[str]:
    nb = {graph.edges[i].from_node for i in graph.up_adj.get(u, ())}
    nb |= {graph.edges[i].to_node for i in graph.down_adj.get(u, ())}
    nb.discard(u)
    return nb


def river_of(graph, run: Iterable[str], drawn: set[str], side: set[str], is_stream_polygon: Callable[[str], bool]
             ) -> set[str]:
    """The run's RIVER: the drawn pieces it touches that are main flow of its own watershed code, or a stream's own
    polygon (its route is the river through a wide reach)."""
    from pipeline.deliver.tiles.export import _kind
    out = set()
    for u in run:
        wsc = graph.nodes[u].wsc
        for v in _neighbours(graph, u):
            if v in side or v not in drawn or v not in graph.nodes:
                continue
            n = graph.nodes[v]
            if _kind(n) == "stream" and wsc and n.wsc == wsc:
                out.add(v)
            elif _kind(n) != "stream" and is_stream_polygon(v):
                out.add(v)
    return out


def calm_zoom(zoom: int, magnitude: int | None) -> int:
    """A calm piece's first zoom: the rung of its own magnitude on the one ladder, at most `CALM_FROM_ZOOM`, never
    earlier than `zoom` (where it was drawn before). `HIDE_BY_OWN_MAGNITUDE` off: `CALM_FROM_ZOOM`."""
    from pipeline.deliver.tiles import ladder
    rung = ladder.zoom_for_magnitude(magnitude) if HIDE_BY_OWN_MAGNITUDE else CALM_FROM_ZOOM
    return max(zoom, min(CALM_FROM_ZOOM, rung))


def short_ends(graph, before: dict[str, int], line_at: Callable[[str], int | None],
               water_at: Callable[[str], int | None], is_side: Callable[[str], bool]):
    """(T1241 second review) Where a raised calm piece leaves a line ending in mid-air. `before`: {raised piece: its
    zoom before}; `line_at(sec)`: the first zoom of `sec`'s stream-layer line as written (hole fills included; None: no
    line); `water_at(sec)`: the first zoom `sec` is drawn as WATER of any kind (its line, a stream's own polygon, a
    lake, a lake's link, a wetland; None never). A raised piece is hidden at zoom k when before <= k < line_at.
    Returns (short, breaks, lakes), each sorted and at its lowest zoom:
      short   (line, hidden piece, k): a stream-layer line that is not a side channel, drawn at k, with no water drawn
              at k below it and a hidden piece among what it flows into: a creek left short. The tiles refuse these.
      breaks  (side piece, hidden piece, k, "ends" | "starts"): a side piece ending on a hidden piece the same way, or
              starting from one (no water drawn at k above it). Reported only (a braid's look).
      lakes   (waterbody, hidden piece, k): a drawn lake or wetland (no line of its own) whose outlets are all
              undrawn at k, one of them hidden. Reported only."""
    def line(s, k):
        z = line_at(s)
        return z is not None and z <= k

    def water(s, k):
        z = water_at(s)
        return z is not None and z <= k
    short: dict[tuple[str, str], int] = {}
    breaks: dict[tuple[str, str, str], int] = {}
    lakes: dict[tuple[str, str], int] = {}
    for h, z0 in before.items():
        z1 = line_at(h)
        for k in range(z0, min(z1 if z1 is not None else CALM_FROM_ZOOM, CALM_FROM_ZOOM)):
            for i in graph.up_adj.get(h, ()):
                n = graph.edges[i].from_node
                if any(water(graph.edges[j].to_node, k) for j in graph.down_adj.get(n, ())):
                    continue
                if line(n, k):
                    if is_side(n):
                        breaks.setdefault((n, h, "ends"), k)
                    else:
                        short.setdefault((n, h), k)
                elif water(n, k):
                    lakes.setdefault((n, h), k)
            for i in graph.down_adj.get(h, ()):
                d = graph.edges[i].to_node
                ups = graph.up_adj.get(d, ())
                if is_side(d) and line(d, k) and not any(water(graph.edges[j].from_node, k) for j in ups):
                    breaks.setdefault((d, h, "starts"), k)
    return (sorted((n, h, k) for (n, h), k in short.items()),
            sorted((n, h, k, w) for (n, h, w), k in breaks.items()),
            sorted((n, h, k) for (n, h), k in lakes.items()))


def calm_pieces(graph, drawn: set[str], side: set[str], *, same_water: Callable[[str], object],
                signature: Callable[[str], object], is_stream_polygon: Callable[[str], bool],
                own_closure: Callable[[str], bool], kept: set[str] | None = None,
                zoom: Callable[[str], int] | None = None, late: set[str] | None = None) -> dict[str, str]:
    """{side-channel piece: the river piece it answers like} for every piece of every CALM run (module doc).
    `same_water(sec)` is its water's identity (items + name), `signature(sec)` what binds it, `own_closure(sec)` whether
    it carries its own closure. A run that would be calm but carries one is kept; its pieces go into `kept`.
    (Second review) `zoom(sec)`, when given, is each piece's first zoom: a run is calm only where EVERY river piece it
    touches is drawn from the run's own first zoom or earlier, so the river is drawn wherever the channel was; a run
    whose river comes in later keeps its zoom (its pieces go into `late`)."""
    out: dict[str, str] = {}
    for run in runs(graph, side):
        river = river_of(graph, run, drawn, side, is_stream_polygon)
        if not river:
            continue                                   # no river to answer like: drawn as it is
        both = list(run) + sorted(river)
        if len({same_water(s) for s in both}) != 1:
            continue                                   # its own name, or a nameless channel by a named river
        if len({signature(s) for s in both}) != 1:
            continue                                   # bound otherwise somewhere: kept at every zoom
        if KEEP_CHANNELS_WITH_THEIR_OWN_CLOSURE and any(own_closure(u) for u in run):
            if kept is not None:
                kept.update(run)
            continue                                   # carries its own closure: drawn at every zoom
        if zoom is not None and max(zoom(v) for v in river) > min(zoom(u) for u in run):
            if late is not None:
                late.update(run)
            continue                                   # its river is drawn only later: the channel is the line there
        partner = min(river)
        for u in run:
            out[u] = partner
    return out


def _frozen(row: dict, drop: tuple[str, ...]) -> tuple:
    return tuple(sorted((k, json.dumps(v, sort_keys=True)) for k, v in row.items() if k not in drop))


def rule_hits(reach_dir: Path, wanted) -> list | None:
    """(T1530) One read of the run's bindings for `signatures` and `own_closures`: (entry, rule, the rule's sections in
    `wanted`, its tributary ones among them) for each bound rule reaching `wanted`, in file order; None for a pre-T73
    run (each reads its rows itself)."""
    from pipeline.atlas.reach.io import iter_rule_groups, rule_section_file
    rs = rule_section_file(reach_dir)
    if not Path(rs).name.endswith(".gz"):
        return None
    want = wanted if isinstance(wanted, (set, frozenset)) else set(wanted)
    out = []
    for eid, rid, secs, trib in iter_rule_groups(rs):
        hit = want.intersection(secs)
        if hit:
            out.append((eid, rid, frozenset(hit), trib & hit))
    return out


def signatures(reach_dir: Path, build_dir: Path, graph, wanted: set[str], hits: list | None = None) -> dict[str, tuple]:
    """{section: what binds it} for `wanted`, from the reach run the bundle is built from (`reach_dir`) and the
    atlas's own facts of the piece: every row of every per-section table, as found (nothing read is interpreted).
    (T1530) `hits`: `rule_hits` of a superset of `wanted`, read once for this and `own_closures`."""
    from pipeline.atlas.reach import dfo_salmon
    from pipeline.atlas.reach.io import (CARRIED_TABLE, OUTSIDE_TABLE, STEELHEAD_TABLE, TIDAL_TABLE, iter_rule_groups,
                                         iter_rule_sections, iter_table, rule_section_file)
    from pipeline.atlas.registry.regions import read_homes

    got: dict[str, dict[str, set]] = defaultdict(lambda: defaultdict(set))
    want = wanted if isinstance(wanted, (set, frozenset)) else set(wanted)
    rs = rule_section_file(reach_dir)
    if hits is not None:
        for eid, rid, hit, trib in hits:
            for s in want.intersection(hit):
                got[s]["rules"].add((eid, rid, "trib" if s in trib else "reach"))
    elif Path(rs).name.endswith(".gz"):
        for eid, rid, secs, trib in iter_rule_groups(rs):   # T1493 s13: a rule at a time
            for s in want.intersection(secs):
                got[s]["rules"].add((eid, rid, "trib" if s in trib else "reach"))
    else:                                       # a pre-T73 run: its rows' scopes as written
        for eid, rid, s, scope in iter_rule_sections(rs):
            if s in want:
                got[s]["rules"].add((eid, rid, scope))
    for name in ("licensing_section", CARRIED_TABLE, STEELHEAD_TABLE, TIDAL_TABLE, OUTSIDE_TABLE):
        for row in iter_table(reach_dir, name):
            s = row["section_id"]
            if s in wanted:
                got[s][name].add(_frozen(row, ("section_id",)))
    for row in dfo_salmon.read(reach_dir):
        hit = wanted.intersection(row.get("sections") or ())
        if hit:
            key = _frozen(row, ("sections",))
            for s in hit:
                got[s]["dfo"].add(key)
    home = read_homes(build_dir)
    out = {}
    for s in wanted:
        g = got.get(s, {})
        n = graph.nodes.get(s)
        out[s] = (tuple(sorted((k, tuple(sorted(v))) for k, v in g.items())), home.get(s),
                  tuple(sorted(a for a in (n.in_areas if n is not None else ()) if answers_without_a_rule(a))))
    return out


def answers_without_a_rule(area: str) -> bool:
    """Is this `StreamNode.in_areas` entry one a piece's answer or colour reads without a rule binding? An atlas area id
    (`area:<kind>:<slug>`) by its kind (`ANSWER_AREA_KINDS`); anything else the atlas stamped (a split's own label,
    "Hamber Prov. Park boundary") cannot be told apart, so it counts: a channel inside one its river is not inside is
    kept."""
    parts = area.split(":")
    if len(parts) >= 3 and parts[0] == "area":
        return parts[1] in ANSWER_AREA_KINDS
    return True


def region_wide(rule: dict) -> bool:
    """Is this rule written over a whole region (or the province), never narrower: every extent of its own is `within`
    an area of `REGION_WIDE_AREA_KINDS` (by id, `area:<kind>:<slug>`, or by family, `area_kind`) or within nothing, and
    names no water. A rule with no extents of its own is not (it names nothing it could be region-wide by)."""
    ext = rule.get("extents") or []
    if not ext:
        return False
    for x in ext:
        if x.get("op") != "within" or x.get("item_id") or x.get("item_ids") or x.get("splits"):
            return False
        aid, kind = x.get("area_id"), x.get("area_kind")
        if aid:
            parts = str(aid).split(":")
            if len(parts) < 3 or parts[0] != "area" or parts[1] not in REGION_WIDE_AREA_KINDS:
                return False
        if kind and kind not in REGION_WIDE_AREA_KINDS:
            return False
    return True


def is_own_closure(rule: dict) -> bool:
    """A FULL closure (`bundle.rules.closure_grade`, the one closure predicate: take 0, may not fish for it, no
    condition; any fish, any dates) narrower than a region-wide rule (`region_wide`): a water row's, a park's, a
    reserve's, a stretch's. (T1723) A standing one is a place on the shore, and closes no water."""
    from pipeline.deliver.bundle.rules.predicates import closure_grade
    return not rule.get("standing") and closure_grade(rule) == "full" and not region_wide(rule)


def own_closures(reach_dir: Path, wanted: set[str], corpus: dict | None = None,
                 hits: list | None = None) -> frozenset[str]:
    """The pieces of `wanted` that carry their own closure: bound by a rule `is_own_closure` says is one (the rule as the
    corpus prints it; every entry used is held to the reach run's `entry_digests`, so it is the rule the run bound), or
    by a closed DFO place (a row the run types with a `closure`, AGENTS 68). (T1530) `hits`: `rule_hits` of a superset
    of `wanted`."""
    from pipeline.atlas.reach import dfo_salmon
    from pipeline.atlas.reach.io import iter_rule_groups, rule_section_file
    from pipeline.regs.parsing.io import entry_digest, read_all_entries
    entries = corpus if corpus is not None else read_all_entries()
    pinned = _report(reach_dir).get("entry_digests") or {}
    rule_of = {}
    for eid, e in entries.items():
        for r in e.get("rules") or []:
            rule_of[(eid, r["rule_id"])] = r
    out, checked = set(), set()
    want = wanted if isinstance(wanted, (set, frozenset)) else set(wanted)
    groups = ((e, r, h, t) for e, r, h, t in hits) if hits is not None else \
        iter_rule_groups(rule_section_file(reach_dir))                         # T1493 s13: a rule at a time
    for eid, rid, secs, _trib in groups:
        hit = want.intersection(secs)
        if not hit:
            continue
        r = rule_of.get((eid, rid))
        if r is None:
            raise SystemExit(f"calm: the reach run at {reach_dir} binds {eid}#{rid}, which the corpus does not print — "
                             "the corpus moved since the run: rerun the reach builder")
        if eid not in checked:
            if pinned.get(eid) != entry_digest(entries[eid]):
                raise SystemExit(f"calm: {eid} is not the entry the reach run at {reach_dir} was cut from (its "
                                 "`entry_digests`) — rerun the reach builder before the tiles")
            checked.add(eid)
        if is_own_closure(r):
            out.update(hit)
    for row in dfo_salmon.read(reach_dir):
        if row.get("closure"):
            out.update(wanted.intersection(row.get("sections") or ()))
    return frozenset(out)


def write(out_dir: Path, raised: dict[str, tuple[str, int]], sid: dict[str, int], reach_digest: str | None,
          kept: dict[str, int] | None = None, filled_back: int = 0, creeks_short: int = 0,
          breaks: Iterable[tuple[str, str, int, str]] = (), lakes: Iterable[tuple[str, str, int]] = ()) -> int:
    """`layers/calm.json`: {"$about", "from_zoom", "by_magnitude", "reach_digest", "pieces": [[piece, river piece, its
    zoom before]], "kept_own_closure": [[piece, its zoom]], "filled_back", "creeks_short", "braid_breaks": [[side
    piece, hidden piece, zoom, "ends" | "starts"]], "lakes_without_a_drawn_outlet": [[waterbody, hidden piece, zoom]]}
    in handles, sorted. `creeks_short` is the guard's own count (`short_ends`; the build refuses any, so a written file
    says 0): its presence proves the tiles were cut by code with the guard. Returns how many pieces."""
    rows = sorted([sid[s], sid[p], z] for s, (p, z) in raised.items())
    (Path(out_dir) / CALM_FILE).write_text(json.dumps({
        "$about": "T1241: side-channel pieces bound like their river, first drawn at the rung of their own magnitude, "
                  "at most from_zoom (tiles/calm.py); "
                  "[piece handle, the river piece it answers like, the zoom it had before]. `kept_own_closure`: "
                  "pieces that would be hidden but carry their own closure, kept at their zoom. `filled_back`: calm "
                  "pieces raised, then drawn again by the hole filling. `braid_breaks`: side pieces ending or "
                  "starting on a hidden piece, `lakes_without_a_drawn_outlet`: drawn waterbodies whose outlets are "
                  "all hidden (both reported). The bundle proves each piece against its own answers "
                  "(bundle/calm.py).",
        "from_zoom": CALM_FROM_ZOOM, "by_magnitude": HIDE_BY_OWN_MAGNITUDE, "reach_digest": reach_digest,
        "pieces": rows, "kept_own_closure": sorted([sid[s], z] for s, z in (kept or {}).items()),
        "filled_back": filled_back, "creeks_short": creeks_short,
        "braid_breaks": sorted([sid[n], sid[h], k, w] for n, h, k, w in breaks),
        "lakes_without_a_drawn_outlet": sorted([sid[n], sid[h], k] for n, h, k in lakes)},
        separators=(",", ":")) + "\n",
        encoding="utf-8")
    return len(rows)


#: (T1276) THE RECORD A RELEASED TILE BUILD KEEPS OF WHAT IT HIDES ZOOMED OUT, in its version folder
#: (`data/release/tiles/<version>/`): {"$about", "reach_digest", "hidden": [piece handle, ...]}, sorted. A data release
#: may pair with an older tile build only when that build hides nothing the release did not prove
#: (`release.manifest.tiles_compatible`); a build with no record (released before T1276) proves nothing.
RECORD = "calm-hidden.json"


def write_record(version_dir: Path, layers_calm: Path) -> None:
    """Write `RECORD` into a tile version folder from the build's `layers/calm.json` (absent: the build hid nothing)."""
    got = json.loads(Path(layers_calm).read_text(encoding="utf-8")) if Path(layers_calm).exists() else {}
    (Path(version_dir) / RECORD).write_text(json.dumps({
        "$about": "T1276: the side-channel pieces this tile build first draws later (tiles/calm.py); a data release "
                  "pairs with this build only when it proved every one (release/manifest.py)",
        "reach_digest": got.get("reach_digest"),
        "hidden": sorted({int(r[0]) for r in got.get("pieces") or ()})}, separators=(",", ":")) + "\n",
        encoding="utf-8")


def read_record(version_dir: Path) -> frozenset[int] | None:
    """The pieces a released tile build hides (`RECORD`), or None when it keeps no record."""
    p = Path(version_dir) / RECORD
    if not p.exists():
        return None
    return frozenset(int(x) for x in json.loads(p.read_text(encoding="utf-8"))["hidden"])


def _report(reach_dir: Path) -> dict:
    """The reach run's `report.json`. RAISES when the run has none: a run with no report is not a run."""
    p = Path(reach_dir) / "report.json"
    if not p.exists():
        raise SystemExit(f"{p} is missing — the tiles cut the calm side channels from a finished reach run:\n"
                         f"    python -m pipeline.atlas.reach.cli --build <atlas> --out {reach_dir}")
    return json.loads(p.read_text(encoding="utf-8"))


def reach_digest_of(reach_dir: Path) -> str:
    """The bindings digest of the reach run the flag was cut from (its `report.json` `digest`, the bundle's
    `meta.reach_digest`)."""
    return _report(reach_dir)["digest"]
