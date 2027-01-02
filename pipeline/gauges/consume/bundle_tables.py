"""The bundle's GAUGE TABLES, written in one place (audit F04, plan 2.7).

    gauge · section_gauge · lake_gauge · gauge_clim · gauge_stats · section_panel · panel_member ·
    basin_member · basin · basin_frame · basin_grid (T376, `pipeline.deliver.bundle.basin_grid`) · section_down

`pipeline.deliver.bundle.build` calls `write()` while the atlas graph and geometries are loaded; nothing
here matches a station (the frozen `matches.json` is read through `pipeline.gauges.matches` and placed
by `pipeline.gauges.consume.place`) and nothing here opens the bundle file itself.
"""

from __future__ import annotations

import collections
import json
import sqlite3
from pathlib import Path

from pipeline.atlas.graph.drainage import AreaModel, fit_area_model
from pipeline.common.curated import GENERATED, SOURCE
from pipeline.common.registry_kinds import is_water
from pipeline.gauges.consume.panels import build as build_panels, through_lake_panels
from pipeline.gauges.feed.record import MIN_RECORD_YEARS, QUANTITIES, record_years


def clim_file(named: Path | None = None) -> Path:
    """The gauge envelope the bundle snapshots: the one the caller names (T667 slice 8: the mini release's invented
    one), else the live feed's, written by `pipeline.gauges.feed.climatology` and read by BOTH the feed publisher and
    this. Under the generated root rather than derived from `data_dir`, which is how it used to resolve to
    `output/output/feeds/...` whenever `data_dir` was defaulted; asked at the call (T1455)."""
    return Path(named) if named is not None else GENERATED.gauges.feeds / "clim.json"


def hydat_station_names(hydat: Path, stations: list) -> dict:
    """(T339) station -> HYDAT's STATION_NAME for every one of `stations`; a station HYDAT does not hold raises."""
    import sqlite3
    with sqlite3.connect(f"file:{hydat}?mode=ro", uri=True) as c:
        got = dict(c.execute("SELECT STATION_NUMBER, STATION_NAME FROM STATIONS"))
    missing = [s for s in stations if s not in got]
    if missing:
        raise SystemExit(f"gauge names: {len(missing)} stations not in HYDAT (e.g. {missing[:3]})")
    return {s: got[s] for s in stations}

def _area_model(source) -> AreaModel:
    """Magnitude -> catchment area, fitted per basin from the named watersheds (the `named_watersheds` layer of the
    source tree `source`, `SOURCE.under(data_dir)`; a missing file or layer raises naming its fetch).

    THE SAME 11,580 POLYGONS THE MAP ALREADY DRAWS, and the reason to fit against them
    rather than against the gauges is that they measure area directly instead of inferring
    it through a station's own catchment: 5.7 times the sample, and splittable by basin, so
    a wet coastal drainage and a dry plateau stop sharing one constant.
    """
    path, layer = source.require("named_watersheds")
    with sqlite3.connect(f"file:{path}?mode=ro", uri=True) as gp:
        pts = [(a * 0.01, m, w) for a, m, w in gp.execute(
            f'SELECT AREA_HA, STREAM_MAGNITUDE, FWA_WATERSHED_CODE FROM "{layer}" '
            "WHERE AREA_HA > 0 AND STREAM_MAGNITUDE > 0 AND FWA_WATERSHED_CODE IS NOT NULL")]
    return fit_area_model(pts)


def _report(what: str, lost: list[str], live: set[str]) -> None:
    """Print every station that fell out of a stage, transmitting ones first.

    NOT a debug aid. A gauge that disappears between stages is a river the app tells people
    is unmeasured, and until this existed the only way to notice was to diff two bundles. A
    silent zero is the one thing this pipeline has repeatedly got wrong: `lake_gauge` went
    from 220 rows to 0 and the build reported success.
    """
    if not lost:
        return
    hot = [x for x in lost if x.split()[0] in live]
    print(f"     {len(lost)} stations {what}"
          + (f" — {len(hot)} of them transmitting:" if hot else ":"))
    for line in hot[:12]:
        print(f"       LIVE  {line}")
    rest = len(lost) - len(hot[:12])
    if rest > 0:
        print(f"       … and {rest:,} more (all in the run log)")


def _near(db, sid, graph, geoms, model, panels, source, *, stations, at_river, matched, years_by_station, regulated, diverted, owner,
          kind_of, continues, cov) -> None:
    """(T2143) `near_panel`, `near_member`, `near_gauge` (nearby.py), and what the build's reader has to look at: the big dams."""
    from pyproj import Transformer
    from pipeline.gauges.consume import nearby
    from pipeline.gauges.consume.main_river import midpoint
    from pipeline.gauges.liveness import speaks_now

    area_of = lambda n: model.area_km2(getattr(n, "stream_magnitude", None), getattr(n, "wsc", ""))  # noqa: E731
    crests, silent = nearby.big_dams(source.dams)
    on, lost = nearby.dam_sections(graph, geoms, area_of, crests)
    dammed, mostly = (nearby.below_dams(graph, area_of, on, share) for share in (nearby.DAM_SHARE, nearby.DAM_MOST))
    tf = Transformer.from_crs("EPSG:4326", "EPSG:3005", always_xy=True)
    gauges = []
    for s in stations:
        st, sec = s["station"], at_river.get(s["station"])
        years = (years_by_station.get(st) or {}).get("discharge", 0)
        # one HYDAT calls regulated speaks for nothing here where a big dam stands above it, else for its own river
        if sec is None or st in diverted or years < nearby.YEARS or s.get("lon") is None or (st in regulated and sec in dammed):
            continue
        area = s.get("area_km2") or area_of(graph.nodes[sec])
        if area and area > 0:
            gauges.append(nearby.Gauge(st, *tf.transform(s["lon"], s["lat"]), float(area), int(years), graph.nodes[sec].wsc or "", st in regulated,
                                       owner.get(sec) or ""))
    near = nearby.build(graph, area_of, panels, gauges, xy=_Middles(geoms, midpoint), water_of=owner, kind_of=kind_of,
                        gauged={owner[n] for n in matched.values() if n in owner}, follows=panels.follows, dammed=dammed, mostly=mostly,
                        speaking={s["station"]: at_river[s["station"]] for s in stations if speaks_now(s) and at_river.get(s["station"])}, continues=continues)
    db.executemany("INSERT INTO near_panel (sid, panel_id, area_km2, alone) VALUES (?,?,?,?)",
                   [(sid[s], p, round(a, 3), int(alone)) for s, (p, a, alone) in sorted(near.by_section.items())])
    db.executemany("INSERT INTO near_member (panel_id, ord, station, same_river, share) VALUES (?,?,?,?,?)",
                   [(p, i, m.station, int(m.same_river), m.share) for p, ms in sorted(near.members.items()) for i, m in enumerate(ms)])
    used = {m.station for ms in near.members.values() for m in ms}
    db.executemany("INSERT INTO near_gauge (station, area_km2, years, regulated) VALUES (?,?,?,?)",
                   [(g.station, round(g.area_km2, 3), g.years, int(g.own_river_only)) for g in gauges if g.station in used])
    cov.filled("near_panel", len(near.by_section))
    cov.filled("near_member", sum(len(ms) for ms in near.members.values()))
    cov.filled("near_gauge", len(used))
    streams = {w for w, k in kind_of.items() if k == "stream"}
    before = {owner[s] for s in panels.by_section if owner.get(s) in streams}
    speaks = {owner[s] for s, (p, _a, _n) in near.by_section.items() if p}
    print(f"     nearby gauges (T2143): {len(streams):,} streams, {len(before):,} with a panel, {len(before | speaks):,} with one or with gauges "
          f"nearby; {len(near.by_section):,} sections share {len(near.members):,} lists of {len(used):,} gauges (of {len(gauges):,} that may speak); "
          f"{sum(1 for s in near.by_section if s in panels.by_section):,} sections had a panel that does not fit, "
          f"{sum(1 for p, _a, _n in near.by_section.values() if not p):,} below a big dam say no flow")
    print(f"     big dams: {len(crests)} of {nearby.BIG_DAM_M:g} m or more in WRIS, {silent} standing dams give no height; {len(dammed):,} sections "
          f"below one{'; no section found for ' + ', '.join(lost) if lost else ''}")
    silenced = collections.Counter(owner.get(s, s) for s, (p, _a, _n) in near.by_section.items() if not p and s in panels.by_section)
    print(f"     no flow below a big dam, where a panel of other rivers spoke (T2216): {', '.join(f'{w} ({n})' for w, n in sorted(silenced.items()))}")
    rivers = sorted(((area_of(graph.nodes[s]) or 0, n, s) for s, n in on.items()), reverse=True)
    for a, n, s in rivers[:60]:
        print(f"       {n}: {a:,.0f} km², on {owner.get(s, s)}")


class _Middles(dict):
    """section -> the middle of its shape (x, y), worked out when asked."""

    def __init__(self, geoms, midpoint):
        super().__init__()
        self._geoms, self._mid = geoms, midpoint

    def get(self, sec, default=None):
        if sec not in self:
            g = self._geoms.get(sec)
            p = None if g is None or g.is_empty else self._mid(g)
            self[sec] = None if p is None else (p.x, p.y)
        return self[sec] or default


def write(db: sqlite3.Connection, build_dir: Path, data_dir: Path, registry_items: list[dict],
          graph, geoms, cov, *, kinds: dict, continues=(), clim_path: Path | None = None) -> None:
    """Which water has a gauge, and how well that gauge speaks for it.

    `kinds`: the registry as `reach.water_kind.kind_of` reads it (`bundle.build._kind_registry`).
    `continues`: the settled `water_continue` links as item ids (`continuation.item_pairs`) — a continuation's gauges
    are a section's own in the donor panels (T76).

    THE ANSWER A USER IS ACTUALLY ASKING FOR. Not "where are the gauges" — a map of 440
    dots tells a person nothing about the creek under their feet. The question is "is
    anything measuring THIS water", and for the great majority of BC the honest answer is
    no. Writing that answer down is the point: a section with no row here is a section the
    app must say nothing about, rather than reaching for the nearest dot.

    Three artifacts, three costs:
      · the station roster        — a fetch, cheap, travels with the repo
      · station -> node           — geometry, expensive, cached beside the build
      · node -> shed              — topology only, re-run freely

    `section_down` is written from the same pass because its contract ties it to this one:
    only shed members are stored, since every hop on a trace to a gauge is inside that
    gauge's shed by definition.
    """
    stations_path = SOURCE.under(data_dir).hydrometric_stations
    if not stations_path.exists():              # P2: no missing-file fallbacks
        raise SystemExit(f"section_gauge: no {stations_path.name} "
                         "(data/fetch_data.py --layers hydrometric_stations)")
    if graph is None:
        raise SystemExit("section_gauge: no graph.pkl in this build")

    from pipeline.gauges import build_gauge_sheds, lake_gauge_links
    from pipeline.gauges.consume.place import nodes_for, summarise
    from pipeline.gauges.matches import check_record, read_match
    from pipeline.gauges.consume.shed import (DOWN_LEN_UNIT_M, downstream_map, lake_reaches, load_stations,
                                              section_lengths)
    from pipeline.gauges.liveness import dormant, may_speak, speaks_now

    from pipeline.common.section_handles import read as _read_handles

    # Every section this function writes is named by its handle. Loaded once (the loader
    # memoises) and shared by gauge, section_gauge, section_panel and section_down, so those
    # four cannot disagree about what a section is called.
    _, sid = _read_handles(build_dir)

    stations = load_stations(stations_path)

    # THE FROZEN MATCH — `data/curated/gauges/matches.json`, the same file the build read to cut
    # rivers at their gauges. Nothing is matched here: the file says where each station is
    # and which water it is on, and `nodes_for` projects that coordinate onto THIS graph,
    # taking the section that begins at the gauge and runs upstream. Node ids move when the
    # sectionizer cuts differently; a published coordinate does not.
    # THE SAME VERSION THE ATLAS CUT AT (N8): refused when the file changed since the atlas build
    check_record(build_dir)
    matches = read_match()                  # a missing file raises (P2: no missing-file fallbacks)
    if not matches:
        from pipeline.gauges.matches import REGENERATE
        raise SystemExit("section_gauge: the gauge match file holds no stations — restore it "
                         f"(git checkout) or regenerate it: `{REGENERATE}`")

    if geoms is None:
        raise SystemExit("section_gauge: no geometries.pkl in this build — stations cannot be "
                         "placed on the graph")
    # EVERY LOSS IS COUNTED. A station that matched and then failed to place, or placed and
    # then won no section, is a river the app will call ungauged — and both used to happen
    # in silence: 79 stations (7 of them active) fell out of `nodes_for` against a cap the
    # matcher did not share, and six active stations, the Fraser at Whonock and the
    # Chilliwack above Slesse among them, lost every section to a tiebreak on station id.
    # Neither showed in any output. See HANDOFF: "the build hides its own regressions".
    place_lost: list[str] = []
    shed_lost: list[str] = []
    placed = nodes_for(matches, graph, geoms, report=place_lost)
    # T691 phase 2: the stations standing at the UPPER end of their section — placed below their cut (`reads: "below"`)
    _reads_below: set[str] = set()
    # T679 #3 (owner 2026-11-12, "One rule, accept the moves"): THE ATLAS'S GAUGE CUT IS THE PLACEMENT where it made one
    # (`place.ATLAS_CUT_PLACES_THE_GAUGE`); every move and every station left on the projection is printed
    from pipeline.gauges.consume.place import ATLAS_CUT_PLACES_THE_GAUGE, nodes_at_cuts
    if ATLAS_CUT_PLACES_THE_GAUGE:
        _cut_rep: dict = {}
        _rows = json.loads((Path(build_dir) / "splits.resolved.json").read_text(encoding="utf-8"))
        _by_line: dict = {}
        # T691 phase 2: a dam's outflow gauge (`reads: "below"`) speaks for the section below its cut
        _below = frozenset(m.station for m in matches if m.reads == "below")
        _at_cut = nodes_at_cuts(_rows, graph, report=_cut_rep, by_line=_by_line, below=_below)
        # T682 (owner 2026-11-12, RULINGS P49): the two stations the owner moved to the other channel (the match row
        # names that line and the atlas cut it at the gauge) are placed at THAT cut, before the hold below
        from pipeline.gauges.consume.place import owner_line
        _owner = owner_line(matches, _by_line, placed, graph)
        if _owner:
            print(f"     gauge placement: {len(_owner)} station(s) on the line the owner named, another channel than "
                  f"the projection ({', '.join(f'{st} -> {n}' for st, n in sorted(_owner.items()))})")
            placed.update(_owner)
            _at_cut.update(_owner)
        # HELD (T678b candidate, 2026-11-12): a cut on ANOTHER blue line than the projection (the Fraser at Albion and
        # Steveston, the Thompson at Kamloops, the Peace near Taylor …) is a move the owner has not seen — the 29 he
        # accepted were all along the gauge's own line. It keeps the projection, printed, until he looks.
        _other = sorted(st for st, n in _at_cut.items() if st in placed and
                        graph.nodes[n].blk != getattr(graph.nodes.get(placed[st]), "blk", None))
        _at_cut = {st: n for st, n in _at_cut.items() if st not in _other}
        _moved = sorted(st for st, n in _at_cut.items() if st in placed and placed[st] != n)
        placed.update({st: n for st, n in _at_cut.items() if st in placed})
        _reads_below = {st for st in _below if st in _at_cut and st in placed}
        print(f"     gauge placement: {len(_at_cut):,} station(s) at their atlas cut, {len(_moved)} moved off the "
              f"projection ({', '.join(_moved[:12])}{' …' if len(_moved) > 12 else ''}); "
              f"{len(_cut_rep['held'])} cut(s) where no section begins and {len(_other)} cut(s) on another blue line "
              f"keep the projection ({', '.join(_other)})")
    prov = {m.station: m for m in matches}
    # A STATION ON A LAKE CUT INTO PARTS STANDS ON ONE PART (T1858): the whole lake owns no section, so it was in no water
    from pipeline.gauges.consume.lake_parts import load_own_level, on_parts, part_outlines, parts_by_lake, serve_parts
    _cut_lakes = parts_by_lake(registry_items)
    _on_part = on_parts(placed, {m.station: (m.lon, m.lat) for m in matches}, _cut_lakes,
                        part_outlines(build_dir, _cut_lakes))
    placed.update(_on_part)
    print(f"     gauge placement: {len(_on_part)} station(s) of a lake cut into parts stand on their part")
    # MATCHED BUT NOT USED (`liveness.dormant`, T226 item 2, owner 2026-10-28): a discontinued station that does not
    # transmit stays matched (matches.json, `gauge.matched_by` / `.match_m`) but is attached to NO water — no
    # `gauge.item_id` / `.sid`, lake, shed, donor panel or basin row. Every reader below takes `matched`, never `placed`.
    asleep = {s["station"] for s in stations if dormant(s)}
    matched = {st: n for st, n in placed.items() if st not in asleep}
    print(f"     dormant: {sum(1 for st in placed if st in asleep):,} placed stations are discontinued and silent — "
          f"matched, attached to no water")
    # A GAUGE ON A DIVERSION STANDS AT ITS INTAKE (T696, owner 2026-11-12, RULINGS P54: "Show 08GC005 above the canal"):
    # the authored rows (data/curated/gauges/diversion_stations.json, checked against HYDAT) placed on this graph. For
    # the donor panels, the route the app draws and `gauge.sid` it reads the river at the intake (`at_river`); the shed
    # keeps its own canal walk and climbs from the intake too. A row that cannot be placed stops the build.
    from pipeline.gauges.consume.diversion import diversion_stations, intakes
    diverted = intakes(graph, diversion_stations(SOURCE.under(data_dir).hydat), matched)
    at_river = {**matched, **{st: i.node for st, i in diverted.items()}}
    for st, i in sorted(diverted.items()):
        print(f"     diversion: {st} at its intake {i.node} ({i.canal_m:.0f} m up its canal), {len(i.above):,} sections "
              f"above it, in place of {', '.join(i.in_place_of)} there")

    # section -> the WATER that owns it, so a client can name the river, not just the gauge.
    #
    # `_is_water` IS LOAD-BEARING HERE, not tidiness. The registry holds 1,473 `area:` items
    # carrying 783,492 section ids against 19,698 waters carrying 61,879 — and `area:` sorts
    # first, so `setdefault` handed every reach inside a park, reserve or indigenous land to
    # the polygon. A gauge measures water; it does not care whose land it stands on. Measured
    # before the filter: 542 of 2,018 `gauge.item_id` and 123 of 220 `lake_gauge` rows named
    # an `area:` id that `_items` never inserted, so the app looked them up and found nothing.
    owner: dict[str, str] = {}
    for i in registry_items:
        if not is_water(i):
            continue
        for sec in i.get("section_ids", []):
            owner.setdefault(sec, i["id"])

    # TIDE AND BACKWATER (T78, owner 2026-10-22: "check and disclose tidal or backwater
    # influence where the record shows it"). HYDAT's tidal remarks + the authored list; a
    # missing HYDAT or list raises (P2) — a flag silently all-0 would say the Fraser at
    # Mission is an ordinary river gauge.
    from pipeline.gauges.consume.tidal import backwater_stations, tidal_stations
    tidal = tidal_stations(SOURCE.under(data_dir).hydat)   # the authored list: `tidal_path`
    # A LAKE'S STANDING BACKWATER (T160): the authored rows, each checked against the station's own HYDAT remark.
    backwater = backwater_stations(SOURCE.under(data_dir).hydat)   # the authored list: `backwater_path`

    # No liveness column of any kind -- see schema.sql. The bundle says a gauge exists and
    # where it is; the feed index says which are talking, by containing them.
    # THE NAME AS A READER WRITES IT (T252 item 3): ECCC publishes "MCGREGOR RIVER AT LOWER CANYON"; the one shared
    # caser (T113 `place_names.display_case`: Mc/Mac/O', ordinals) makes it "McGregor River at Lower Canyon", once, here
    # — the app shows `gauge.name` as it comes and no longer re-cases it ("Mcgregor").
    from pipeline.deliver.bundle.place_names import display_case
    # (T339) THE NAME IS HYDAT'S: the Province's stations layer lags a rename (08MH044 "AT WHONOCK" is HYDAT 2026-10-19's
    # "AT ALBION", ~6 km downstream; 08HB083 "5TH AVENUE" is "5TH STREET"). Every station of the layer is in HYDAT; one
    # that is not stops the build rather than keep the layer's name.
    hydat_names = hydat_station_names(SOURCE.under(data_dir).hydat, [s["station"] for s in stations])
    db.executemany("INSERT INTO gauge (station, name, item_id, sid, lon, lat, area_km2, mag, "
                   "matched_by, match_m, tidal, backwater, diversion) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)", [
        (s["station"], display_case(hydat_names[s["station"]]),
         owner.get(at_river.get(s["station"], "")),
         sid.get(at_river[s["station"]]) if s["station"] in at_river else None,
         s["lon"], s["lat"], s.get("area_km2"),
         # where it stands (a diversion: where it reads the river, its intake), attached or not
         (graph.nodes[at_river.get(s["station"]) or placed[s["station"]]].stream_magnitude
          if s["station"] in placed else None),
         prov[s["station"]].resolved_by if s["station"] in prov else None,
         prov[s["station"]].distance_m if s["station"] in prov else None,
         1 if s["station"] in tidal else 0,
         1 if s["station"] in backwater else 0,
         1 if s["station"] in diverted else 0)
        for s in stations])
    cov.filled("gauge", len(stations))

    # ECCC's own ACTIVE status, not today's traffic (`liveness.may_speak`, T122). 27 BC stations are active but silent
    # right now — seasonal gauges shut for the winter — and filtering on traffic would
    # delete their sheds every autumn and rebuild them every spring. Retired stations keep
    # their `gauge` row and climatology; what they lose is the claim to speak for reaches
    # they can no longer say anything about.
    active = {s["station"] for s in stations if may_speak(s)}
    # THE WATER KIND (T121): a station is a lake's by the registry's kind of its water, never by the
    # node's shape (`shed.is_lake_station` -> `reach.water_kind.kind_of`)
    # THE POLICY (T93): every candidate the walks reach is kept with its relationship (`gauge_relation`); which may
    # speak is `GAUGE_POLICY` — 'drainage_continued' (owner 2026-10-28, Q31): the gate, plus a gauge up a water this one
    # continues as. `owner` / `continues` are what make a candidate `joined`.
    from pipeline.gauges.consume.shed import GAUGE_POLICY, dist_bucket, rel_code, shown_rel as _shown_rel
    candidates: list = []
    links = build_gauge_sheds(graph, stations, matched, prefer=active, report=shed_lost,
                              registry=kinds, policy=GAUGE_POLICY, candidates=candidates,
                              water_of=owner, continues=continues, diversions=diverted,
                              at_top=frozenset(_reads_below))
    # `section_gauge` is written below, after the panels: T825's rule reads their areas (`main_river`).
    db.executemany("INSERT INTO gauge_relation (sid, station, rel, dist_m, hops, ratio, trust, joined) "
                   "VALUES (?,?,?,?,?,?,?,?)",
                   [(sid[c.section_id], c.station, c.rel, c.dist_m, c.hops, c.ratio, c.trust, int(c.joined))
                    for c in candidates])
    cov.filled("gauge_relation", len(candidates))
    print(f"     gauge policy '{GAUGE_POLICY}': {len(links):,} sections speak, of {len(candidates):,} candidates")

    # Lake stations, linked to the lake's registry item rather than to a reach.
    # NONE IS DROPPED (T1858): a working gauge on a lake of no water is a page that says the lake has no gauge.
    on_lakes = lake_gauge_links(graph, stations, matched, kinds)
    homeless = [f"{st} at {node}" for node, st in on_lakes if node not in owner]
    if homeless:
        raise SystemExit(f"lake_gauge: {len(homeless)} lake station(s) stand on a lake no water owns: {', '.join(homeless)}")
    lakes = [(owner[node], st) for node, st in on_lakes + serve_parts(on_lakes, _cut_lakes, owner, load_own_level())]
    db.executemany("INSERT OR IGNORE INTO lake_gauge VALUES (?,?)", sorted(set(lakes)))
    cov.filled("lake_gauge", len(set(lakes)))

    # THE ENVELOPE, from the same file the feed publisher reads.
    #
    # ONE PRODUCER, TWO CONSUMERS. `pipeline.gauges.feed.climatology` reads HYDAT and writes
    # clim.json; the 30-minute feed job turns today's discharge into a percentile with it,
    # and the bundle snapshots it here so a client can draw a seasonal band and date an old
    # spot offline. Building it twice would be two envelopes that can disagree about the
    # same river.
    clim_path = clim_file(clim_path)
    if clim_path.exists():
        clim = json.loads(clim_path.read_text(encoding="utf-8"))
        # ONE BLOB PER (station, parameter) — the packing is described in schema.sql. Built
        # here rather than in a helper because this is the only writer; the only READER is
        # the app, and `pipeline/tests/test_bundle_clim.py` pins the two to the same layout.
        import struct

        rows, n_pentads = [], 0
        for st, by_param in sorted(clim.get("stations", {}).items()):
            for param, by_pent in sorted(by_param.items()):
                buf = bytearray()
                for pent, bands in sorted(by_pent.items(), key=lambda kv: int(kv[0])):
                    pe = int(pent)
                    if not 0 <= pe < 73:      # the axis is 73 pentads; anything else is a bug
                        raise SystemExit(f"gauge_clim: pentad {pe} out of range for {st}/{param}")
                    buf.append(pe)
                    buf += struct.pack("<5f", *(float(b) for b in bands))
                    n_pentads += 1
                if buf:
                    rows.append((st, param, bytes(buf)))
        db.executemany("INSERT INTO gauge_clim (station, parameter, bands) VALUES (?,?,?)",
                       rows)
        cov.filled("gauge_clim", len(rows))
        print(f"     clim: {n_pentads:,} pentads packed into {len(rows):,} envelopes")

        srows = [(st, param, s_.get("from_year"), s_.get("to_year"), s_.get("years"),
                  s_.get("days"))
                 for st, by_param in sorted(clim.get("stats", {}).items())
                 for param, s_ in sorted(by_param.items())]
        db.executemany("INSERT INTO gauge_stats VALUES (?,?,?,?,?,?)", srows)
        cov.filled("gauge_stats", len(srows))
        print(f"     envelope: HYDAT {clim.get('release')}")
    else:                                       # P2: no missing-file fallbacks
        raise SystemExit(f"gauge_clim: no {clim_path} — "
                         "run pipeline.gauges.feed.climatology (needs HYDAT)")

    # THE DONOR PANELS, AFTER `gauge_stats` BECAUSE THEY READ IT. Built earlier, the record
    # lengths came back empty and every panel was silently skipped — the only symptom was a
    # "not wired" line that looked like a missing input rather than an ordering bug.
    #
    # `section_gauge` above is one station per reach; this is the SET that
    # can each say something, which is the same question asked of a province whose gauge
    # network is far sparser than its stream network.
    #
    # THE GATES NEED FACTS FROM TWO OTHER FILES, and a panel built without them is worse
    # than no panel: a regulated donor reports a dam's release schedule as if it were
    # rainfall, and a three-year record cannot carry a percentile at all. So this is skipped
    # rather than approximated when either is missing.
    hydat = SOURCE.under(data_dir).hydat
    # THE RECORD PER QUANTITY (T110): `record_years(stats, station, quantity)` over clim.json's `stats` — the same rows
    # `gauge_stats` was just written from. It was `max(years)` across quantities here, so 07ED001 (59 years of
    # discharge, 4 of level) weighed its level reading as a 59-year record.
    rec_stats = clim.get("stats", {})
    years_by_station = {st: {q: record_years(rec_stats, st, q) for q in QUANTITIES} for st in sorted(rec_stats)}
    regulated: set[str] = set()
    if hydat.exists():
        with sqlite3.connect(f"file:{hydat}?mode=ro", uri=True) as hy:
            # ANY regulated period bars the station. `STN_REGULATION` carries year ranges,
            # so a gauge that was natural until a dam was built could in principle speak for
            # its own early record — but the percentile it publishes today is computed over
            # the whole record, so today it cannot.
            regulated = {r[0] for r in hy.execute(
                "SELECT DISTINCT STATION_NUMBER FROM STN_REGULATION WHERE REGULATED=1")}
    else:                                       # P2: no missing-file fallbacks
        raise SystemExit(f"section_panel: no {hydat} — cannot screen regulated donors "
                         "(python data/fetch_data.py --layers hydat)")

    if not years_by_station:
        raise SystemExit("section_panel: gauge_stats is empty — clim.json carries no record "
                         "lengths")
    else:
        model = _area_model(SOURCE.under(data_dir))
        # REGULATED STATIONS ARE PASSED THROUGH, NOT FILTERED OUT HERE.
        #
        # The regulation flag travels with the donor and `panel.eligible` decides what it
        # means: barred from being carried onto other water, admitted for water that is all
        # but its own. Dropping them here made that decision unreachable — 137 of the 431
        # stations transmitting today are flagged regulated, the Skagit at the International
        # Boundary among them, and the rule that was supposed to let it speak for the Skagit
        # never ran because the station was gone two steps earlier.
        donors = [(st, at_river[st], years_by_station[st], st in regulated)
                  for st in at_river
                  if any(y >= MIN_RECORD_YEARS for y in years_by_station.get(st, {}).values())]
        # `owner` (section -> water) is what makes a donor a section's OWN gauge, which then
        # leads its answer — owner 2026-10-22, "a water's own gauge comes first" (panel.py).
        # NO `realtime` FLAG (owner 2026-10-22, "chosen live"): every donor with a record is a
        # member or lead candidate, ranked as ever; which of them answers is the feed's business,
        # at read time. The roster's flag is a snapshot that drifts — see build_panels.build.
        measures: dict[str, set[str]] = collections.defaultdict(set)
        for st, param in db.execute("SELECT station, parameter FROM gauge_stats"):
            measures[st].add(param)
        # `kind_of`: a STREAM water's polygons (sloughs, canals — owner 2026-10-22 late) are walked like its lines,
        # and one left unanswered takes its line's answer; the water's kind decides, never the polygon's geometry. See
        # build_panels.flowing and build_panels.stream_polygons.
        # `continues`: across a `water_continue` link the gauges are the section's own (T76: the Vedder is led by the
        # Chilliwack's 08MH001) — one system, the same gates. See build_panels.own_distances.
        panels = build_panels(graph, model, donors, water_of=owner, continues=continues,
                              kind_of={i["id"]: i.get("kind") for i in registry_items if is_water(i)},
                              measures=measures,
                              published={s["station"]: s["area_km2"] for s in stations
                                         if s.get("area_km2")},
                              diversions=diverted)
        # CLOSED DOWNSTREAM, WITH EACH REACH'S LENGTH (T252): a lake's pointer carries the walk on to its outlet, and
        # `len` (in DOWN_LEN_UNIT_M) lets the app say "about N km along the river" by summing a route's reaches.
        # SEEDED with shed members and every NAMED section a donor panel speaks for (T252): a named water's braid or
        # side channel (the upper Pitt's, beside Pitt Lake) is no shed member, and without a pointer of its own its
        # donor map said "no mapped path". Unnamed panel sections stay out: 64k more rows (+470 kB gz) for little.
        # Built HERE, before the panels are written, because the panels' lake flags are read off these routes.
        down = downstream_map(graph, [*(l.section_id for l in links),
                                      *(s for s in panels.by_section if s in owner)])
        lens = section_lengths(graph, down)
        # (T296) `lake`: 1 where the reach is a lake (`shed.lake_reaches`, the donor walk's own definition) — and each
        # panel member whose route crosses one is flagged (`through_lake_panels`, owner 2026-10-29: "the map should
        # match the data in the click"): the map, the sheet and a saved spot weigh it down alike (`lakeDamped`).
        lakes = lake_reaches(graph, down, owner, {i["id"]: i.get("kind") for i in registry_items if is_water(i)})
        before = len(panels.members)
        panels = through_lake_panels(panels, down, lakes, dict(at_river))
        flagged = sum(1 for ms in panels.members.values() if any(m.lake for m in ms))
        print(f"     lakes: {len(lakes):,} lake reaches on the routes; {flagged:,} panels carry a member across one "
              f"({before:,} -> {len(panels.members):,} panels)")
        db.executemany("INSERT INTO section_panel (sid, panel_id, area_km2) VALUES (?,?,?)",
                       [(sid[_s], _p, _a) for _s, _p, _a in panels.section_rows()])
        db.executemany("INSERT INTO panel_member VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                       panels.member_rows())
        # (T679 #8) the members on each section's own water, by the ranking's rule (`Panels.own`)
        own_rows = [(sid[_s], _b) for _s, _b in panels.own_rows()]
        db.executemany("INSERT INTO section_own (sid, bits) VALUES (?,?)", own_rows)
        cov.filled("section_own", len(own_rows))
        cov.filled("section_panel", len(panels.by_section))
        cov.filled("panel_member", sum(len(v) for v in panels.members.values()))
        print(f"     panels: {len(panels.by_section):,} sections share "
              f"{len(panels.members):,} donor sets "
              f"({len(panels.by_section)/max(len(panels.members),1):.0f}x), "
              f"from {len(donors):,} eligible stations")

        # THE GAUGES NEARBY, for the streams no gauge of their panel fits (T2143, q-donors-1 "Wide"); every other panel stays as it is
        _near(db, sid, graph, geoms, model, panels, SOURCE.under(data_dir), stations=stations, at_river=at_river, matched=matched,
              years_by_station=years_by_station, regulated=regulated, diverted=diverted, owner=owner,
              kind_of={i["id"]: i.get("kind") for i in registry_items if is_water(i)}, continues=continues, cov=cov)

        # A WATER READS A GAUGE ABOUT ITS OWN SIZE, ON ITS OWN MAIN RIVER (T825, owner 2026-11-17 15:04): where the walk's
        # gauge drains under a tenth of the section's water (the panels' area: a side channel is sized by its river), the
        # section reads the nearest flow gauge on its main river of about its size, or none (`main_river`). The shed
        # links above stay the seeds of `section_down`, so the routes are unchanged.
        from pipeline.gauges.consume import main_river
        from pipeline.gauges.consume.panels import mainstem_candidates
        area_of = lambda n: model.area_km2(getattr(n, "stream_magnitude", None), getattr(n, "wsc", ""))  # noqa: E731
        led, why = main_river.apply(
            links, graph, geoms,
            target_area={s: a for s, (_p, a) in panels.by_section.items() if a},
            donor_area={m.station: m.area_km2 for ms in panels.members.values() for m in ms},
            flows={st for st in active if "discharge" in measures.get(st, ())},
            station_xy={s["station"]: (s["lon"], s["lat"]) for s in stations
                        if s.get("lon") is not None and s.get("lat") is not None},
            station_section=dict(at_river), water_of=owner,
            adopt=lambda: mainstem_candidates(graph, area_of))
        print(f"     main-river gauges (T825): {len(why['rechosen']):,} sections re-chosen, "
              f"{len(why['none']):,} left with none")
    db.executemany("INSERT INTO section_gauge (sid, station, trust, mag, rel, dist_b) VALUES (?,?,?,?,?,?)",
                   [(sid[l.section_id], l.station, l.trust,
                     graph.nodes[l.section_id].stream_magnitude, rel_code(_shown_rel(l)), dist_bucket(l.dist_m))
                    for l in led])
    cov.filled("section_gauge", len(led))


    # ---- the zoomed-out field: which station speaks for each catchment ---------------
    #
    # PRECOMPUTED HERE and not on the client, for the same reason the panels are: it needs
    # geometry the client does not ship, it changes with the gauge network rather than with
    # the weather, and doing it on every pan would be a point-in-polygon sweep of 11,000
    # shapes. The tile carries a bare `basin_id`; this is what turns it into a reading.
    try:
        from pipeline.gauges.consume.basins import gauged_groups, roster, sections_in_groups
        from pipeline.gauges.consume.basins import groups_to_measure, land_inside
        from pipeline.gauges.consume.diversion import above
        from pipeline.deliver.tiles.basins import LAYER as _GROUPS, groups as _groups

        _frame = _groups(str(SOURCE.under(data_dir).require(_GROUPS)[0]))
        # EVERY station with a coordinate, live or not. Which of them is transmitting is the
        # feed's business and changes every half hour; this file must not encode it.
        #
        # A BASELINE IS NOT LIVENESS, though, and this conflated them. The field colours a
        # group by where its reading sits against that station's own history, so a station
        # with no climatology cannot produce a percentile TODAY OR EVER. Unlike liveness,
        # that is static, known here, and disqualifying — so it is filtered here, while
        # which gauges are transmitting stays the feed's business.
        _pts = [(r[0], r[1], r[2], r[3]) for r in db.execute(
            "SELECT g.station, g.lon, g.lat, g.area_km2 FROM gauge g "
            "WHERE g.lon IS NOT NULL AND g.lat IS NOT NULL "
            "  AND EXISTS (SELECT 1 FROM gauge_clim c WHERE c.station = g.station)")
            if r[0] not in asleep]      # a dormant station speaks for no catchment either (T226)
        _gauged = gauged_groups(_pts, _frame)
        # A DAM'S GAUGE STEPS BACK where others measure a fifth of the land inside the group (T1857): the land is told
        # from the streams, and only for the groups that hold both kinds of gauge
        _ask = groups_to_measure(_gauged, regulated)
        _in_group, _len_m = sections_in_groups(graph, geoms, _frame[_frame["basin_id"].isin(_ask)])
        # (whole lengths, also outside those groups: a gauge's water starts anywhere)
        _inside = land_inside({b: _gauged[b] for b in _ask},
                              dict(zip(_frame["basin_id"], _frame.geometry.area / 1e6)), _in_group,
                              {st: above(graph, matched[st]) for b in _ask for st, _a in _gauged[b] if st in matched}, _len_m)
        _basins = roster(_gauged, rec_stats, regulated, _inside)
        print(f"     basins: {len(_ask)} groups hold a dam's gauge and another; the land inside is told for "
              f"{len(_inside)} of their {sum(len(_gauged[b]) for b in _ask)} gauges")
        if _basins:
            db.executemany("INSERT INTO basin_member VALUES (?,?,?,?,?,?,?)",
                           ((b, *row) for b, rows in sorted(_basins.items()) for row in rows))
            cov.filled("basin_member",
                       sum(len(rows) for rows in _basins.values()))
            print(f"     basins: {len(_basins):,} of {len(_frame):,} watershed groups have "
                  f"a gauge in them "
                  f"({100*len(_basins)/max(len(_frame),1):.0f}% of the province)")
        else:
            raise SystemExit("basin_member: no watershed groups resolved to a station")
        # (T376) the same groups by name and by place: what the app names a group with, and finds one by a point
        from pipeline.deliver.bundle import basin_grid as _basin_grid
        _basin_grid.write(db, _frame, cov)
    except Exception as _exc:                                   # noqa: BLE001
        # P2 (no missing-file fallbacks): a missing groups layer used to be a skip, and the
        # bundle built "fine" with no basins. It stops the build now, naming the cause.
        raise SystemExit(f"basin_member: not built: {_exc}") from _exc

    # the pointers, their lengths and lakes, built with the panels above (T252, T296)
    db.executemany("INSERT INTO section_down (sid, down_sid, len, lake) VALUES (?,?,?,?)",
                   [(sid[s], sid[down[s]], round(lens[s] / DOWN_LEN_UNIT_M), 1 if s in lakes else None)
                    for s in sorted(down)])
    cov.filled("section_down", len(down))

    bands: dict[str, int] = {}
    for l in led:
        bands[l.trust] = bands.get(l.trust, 0) + 1
    live = {s["station"] for s in stations if speaks_now(s)}
    _report("could not be placed on this graph", place_lost, live)
    _report("placed but spoke for no section", shed_lost, live)
    print(f"     match: {summarise(matches)}")
    print(f"     bands: " + ", ".join(f"{bands.get(b, 0):,} {b}" for b, _ in
                                      __import__("pipeline.gauges",
                                                 fromlist=["x"]).TRUST_BANDS))
