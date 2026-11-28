"""(T1241) A SIDE CHANNEL THAT ANSWERS LIKE ITS RIVER IS DRAWN FROM z12 — the braided river reads as one line zoomed
out (owner 2026-11-26: "D: simplify the water itself", which includes C's map calming; notes `braids-design` option A,
`water-options` C).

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
piece the reader closes on any day (`KEEP_CLOSED_CHANNELS`, read from the status index of this atlas: the tiles are cut
before the bundle, so on a first build there is none and NOTHING is hidden, said in `calm.json` `held` and on the log;
the tiles are cut again once a deliver has written one). Calm pieces first
draw at `CALM_FROM_ZOOM` (never earlier than the ladder already put them); `export.fill_zooms` still closes any hole
inside one water after, so a calm piece that is the only link between two drawn runs of its water draws again.

WHY THE TILES AND NOT THE STYLE. A feature that is not in a tile below z12 cannot be drawn, tapped, highlighted,
outlined, striped closed or labelled there (`stream_name` is merged from the written first zooms): one rule, on the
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
#: the tile layer file listing the pieces it raised (beside `undrawn.json`)
CALM_FILE = "calm.json"
#: (T1241, the ticket's own words, the main chat 2026-11-28) A CHANNEL THAT IS EVER CLOSED IS DRAWN AT EVERY ZOOM: Work
#: says a channel carrying "a closure" is kept, Acceptance "No closed ... channel is ever hidden". CLOSED is the reader's
#: own word for a closed water, the status index's `closed` code (`status_index.closes`: on that day EVERY game fish's
#: answer is an unconditional closure that speaks; hours, weekdays, one bank or one species never close a day), on ANY
#: of the 366 days. The widest honest reading: a species closure is not one (every one of the 3,693 side channels the
#: rule would hide carries some species' closure, its river's too: that reading would hide nothing). False hides a
#: channel closed together with its river too (the owner's question: +1,149 lines on 2026-11-28).
KEEP_CLOSED_CHANNELS = True
#: THE AREA KINDS (`area:<kind>:<slug>`, `StreamNode.in_areas`) A PIECE'S ANSWER OR COLOUR READS WITHOUT A RULE BINDING:
#: national parks (a province-wide requirement stops there, `bundle.licensing.PROVINCE_EXCEPT_KINDS`) and land the
#: public may not enter or enters by permit (the `no_access` layer's two kinds: the map's fourth colour, the page's
#: banner). Every other area (parks, reserves, WMAs, regions, MU groups, watersheds) reaches the answer only through the
#: rules it binds, already in the signature: measured on the 2026-11-25 atlas, holding every area kept 1,890 runs
#: (2,602 pieces) the bundle answers exactly like their river.
ANSWER_AREA_KINDS = ("national_parks", "restricted_land_access", "permit_land_access")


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


def calm_pieces(graph, drawn: set[str], side: set[str], *, same_water: Callable[[str], object],
                signature: Callable[[str], object], is_stream_polygon: Callable[[str], bool],
                closed: Callable[[str], bool], kept_closed: set[str] | None = None) -> dict[str, str]:
    """{side-channel piece: the river piece it answers like} for every piece of every CALM run (module doc).
    `same_water(sec)` is its water's identity (items + name), `signature(sec)` what binds it, `closed(sec)` whether the
    reader closes it on some day (`closed_on_some_day`). A run that would be calm but holds a closed piece is kept
    (`KEEP_CLOSED_CHANNELS`); its pieces go into `kept_closed` when one is given."""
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
        if KEEP_CLOSED_CHANNELS and any(closed(u) for u in run):
            if kept_closed is not None:
                kept_closed.update(run)
            continue                                   # closed on some day: drawn at every zoom
        partner = min(river)
        for u in run:
            out[u] = partner
    return out


def _frozen(row: dict, drop: tuple[str, ...]) -> tuple:
    return tuple(sorted((k, json.dumps(v, sort_keys=True)) for k, v in row.items() if k not in drop))


def signatures(reach_dir: Path, build_dir: Path, graph, wanted: set[str]) -> dict[str, tuple]:
    """{section: what binds it} for `wanted`, from the reach run the bundle is built from (`reach_dir`) and the
    atlas's own facts of the piece: every row of every per-section table, as found (nothing read is interpreted)."""
    from pipeline.atlas.reach import dfo_salmon
    from pipeline.atlas.reach.io import (CARRIED_TABLE, OUTSIDE_TABLE, STEELHEAD_TABLE, TIDAL_TABLE, iter_rule_sections,
                                         iter_table, rule_section_file)
    from pipeline.atlas.registry.regions import read_homes

    got: dict[str, dict[str, set]] = defaultdict(lambda: defaultdict(set))
    for eid, rid, s, scope in iter_rule_sections(rule_section_file(reach_dir)):
        if s in wanted:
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


def closed_on_some_day(status_index: Path, handles: str) -> tuple[frozenset[int] | None, dict | None]:
    """(the section handles the status index closes on at least one day, {handles, reach_digest} of that index), or
    (None, None) when there is no status index of THIS atlas (`handles`, the section-handles digest) at `status_index`:
    a first build, before any deliver. The caller then hides nothing (`export._calm`), loudly; never a guess."""
    from pipeline.deliver.status_index import CLOSED, Index
    p = Path(status_index)
    if not p.exists():
        return None, None
    idx = Index(p.read_bytes())
    if idx.handles != handles:
        return None, None
    closed = frozenset(s for s, pi in idx.sections.items() if CLOSED in idx.profiles[pi])
    return closed, {"handles": idx.handles, "reach_digest": idx.reach_digest}


def write(out_dir: Path, raised: dict[str, tuple[str, int]], sid: dict[str, int], reach_digest: str | None,
          status: dict | None = None, kept_closed: dict[str, int] | None = None, held: str | None = None) -> int:
    """`layers/calm.json`: {"$about", "from_zoom", "reach_digest", "status_index", "held", "pieces": [[piece, river
    piece, its zoom before]], "kept_closed": [[piece, its zoom]]} in handles, sorted. `held`: why nothing was hidden.
    Returns how many pieces."""
    rows = sorted([sid[s], sid[p], z] for s, (p, z) in raised.items())
    (Path(out_dir) / CALM_FILE).write_text(json.dumps({
        "$about": "T1241: side-channel pieces bound like their river, first drawn at from_zoom (tiles/calm.py); "
                  "[piece handle, the river piece it answers like, the zoom it had before]. `kept_closed`: calm "
                  "pieces drawn before from_zoom kept there because the status index closes them on some day. "
                  "The bundle proves each against its own answers (bundle/calm.py).",
        "from_zoom": CALM_FROM_ZOOM, "reach_digest": reach_digest, "status_index": status, "held": held,
        "pieces": rows, "kept_closed": sorted([sid[s], z] for s, z in (kept_closed or {}).items())},
        separators=(",", ":")) + "\n", encoding="utf-8")
    return len(rows)


def reach_digest_of(reach_dir: Path) -> str:
    """The bindings digest of the reach run the flag was cut from (its `report.json` `digest`, the bundle's
    `meta.reach_digest`). RAISES when the run has no report: a run with no report is not a run."""
    p = Path(reach_dir) / "report.json"
    if not p.exists():
        raise SystemExit(f"{p} is missing — the tiles cut the calm side channels from a finished reach run:\n"
                         f"    python -m pipeline.atlas.reach.cli --build <atlas> --out {reach_dir}")
    return json.loads(p.read_text(encoding="utf-8"))["digest"]
