"""T1645 step 2: a fishery notice's own place, from the curated file through the reach run to the bundle's answer.

Toy data (`test_dfo_closure_build`'s X River), the REAL `build_reach` and `deliver.salmon.build`."""
from __future__ import annotations

import json

import pytest

from pipeline.atlas.reach import dfo_salmon as D
from pipeline.deliver import salmon as S
from pipeline.regs.dfo_salmon import entries as E
from pipeline.regs.dfo_salmon import notice_places as NP
from pipeline.regs.dfo_salmon import notices as N
from pipeline.regs.parsing.entry_models import Extent
from pipeline.tests.test_dfo_closure_build import OPEN, SID, _ef, _place, _reach
from pipeline.tests.test_registry_flowing import _river

PLACE = {"location_id": "3:x-drainage:notice", "region": "3", "name": "X drainage", "where": "the X drainage",
         "extents": [{"op": "between", "splits": ["x_river__bar_lake", "x_river__lake_1"], "item_id": "gnis:1"}],
         "note": "why", "approved": "Owner"}
NOTICE = {"fn": "FN0001", "doc_id": "1", "name": "X drainage", "from": "2026-05-15", "to": "2027-03-31", "area": "X River",
          "rows": ["Effective May 15", "Chinook Salmon: 0 (zero)"], "items": ["gnis:1"], "items_from": "by name",
          "approved": "Owner", "closes": {"place": PLACE["location_id"], "species": ["CH"],
                                          "rows": ["Chinook Salmon: 0 (zero)"]}}


def _places(tmp_path, *places, fmt=NP.FORMAT):
    p = tmp_path / "notice_places.json"
    p.write_text(json.dumps({"format": fmt, "places": list(places)}), encoding="utf-8")
    return NP.load(p)


def _bundle(monkeypatch, places, notices, own=(10, 11, 12, 13), rules=OPEN):
    ef = _ef(_place(excludes=(), text="Whole river"))
    placed = _reach(monkeypatch, ef, [])
    g, reg = _river()
    placed += D.resolve_notice_places(places, reg, g, outside=frozenset())
    feeds = {"3": {"date_modified": "2026-11-15", "locators": [{"fingerprint": "fa", "rules": rules}]}}
    files = NP.with_notices({"3": ef}, places, notices, placed)
    return S.build(files, feeds, placed, SID, {"gnis:1": list(own)}, section_regions=None)


def _says(payload, sections, sid, fish, day):
    from pipeline.regs.dfo_salmon.live import _at
    chain = payload["chains"][dict(sections)[sid]]
    return payload["verdicts"][_at(chain["sp"][S.SPECIES.index(fish)], S.DAYS.index(day))]


def test_the_notice_closes_its_fish_on_its_water_and_days_and_the_page_answers_the_rest(monkeypatch, tmp_path):
    payload, sections = _bundle(monkeypatch, _places(tmp_path, PLACE), [NOTICE])
    shut = _says(payload, sections, 11, "CH", 720)
    assert (shut["s"], shut["t"]) == ("closed", "Chinook Salmon: 0 (zero) (DFO fishery notice FN0001, 2026) (May 15–Mar 31)")
    assert _says(payload, sections, 11, "CH", 331)["s"] == "closed"
    assert _says(payload, sections, 11, "CH", 401)["s"] == "open"          # before the notice's first day
    assert _says(payload, sections, 11, "CO", 720)["s"] == "open"          # another fish
    assert _says(payload, sections, 10, "CH", 720)["s"] == "open"          # another part of the river
    assert payload["pr"][PLACE["location_id"]] == ["DFO fishery notice FN0001, 2026: Effective May 15",
                                                   "DFO fishery notice FN0001, 2026: Chinook Salmon: 0 (zero)"]
    assert payload["p"][PLACE["location_id"]] == {"r": "3", "water": "X drainage"}


def test_a_renewal_speaks_for_the_place(monkeypatch, tmp_path):
    later = {**NOTICE, "fn": "FN0002", "from": "2027-05-15", "to": "2028-03-31"}
    payload, sections = _bundle(monkeypatch, _places(tmp_path, PLACE), [later, NOTICE])
    assert _says(payload, sections, 11, "CH", 720)["t"] == "Chinook Salmon: 0 (zero) (DFO fishery notice FN0002, 2027) (May 15–Mar 31)"


def test_a_renewal_on_other_days_adds_its_days(monkeypatch, tmp_path):
    later = {**NOTICE, "fn": "FN0002", "from": "2027-04-20", "to": "2028-03-31"}
    payload, sections = _bundle(monkeypatch, _places(tmp_path, PLACE), [later, NOTICE])
    assert [_says(payload, sections, 11, "CH", d)["s"] for d in (401, 420, 720)] == ["open", "closed", "closed"]


def test_an_ended_notice_stands_behind_a_named_water_and_before_the_defaults(monkeypatch, tmp_path):
    """The worker says "check DFO" at `-ended`: never before a page's own row for the water, its closure least of all."""
    payload, sections = _bundle(monkeypatch, _places(tmp_path, PLACE), [NOTICE])
    chain = payload["chains"][dict(sections)[11]]["l"]
    assert chain == ["3:x-drainage:notice", "3:x-river:whole", "3:x-drainage:notice-ended"]
    assert 2 < NP.ENDED_PRECEDENCE <= 3 < NP.PRECEDENCE


def test_an_opening_a_water_only_inherits_is_no_answer_when_the_notice_runs_out(monkeypatch, tmp_path):
    """(T2147) The Silver Salmon River has no row of its own: the Taku River's, "including tributaries", opened its coho from
    April 1 to May 14 while DFO's notice still ran. On such a water (section 11, not the page place's own) the ended notice
    stands before that row: "check DFO"; on the water the page names itself, its opening stands; a closure it inherits
    stays. MUTATION: `own_first` without `_ended` reads "open" on section 11."""
    places = _places(tmp_path, PLACE)
    n = {**NOTICE, "closes": {**NOTICE["closes"], "species": ["SA"]}}
    payload, sections = _bundle(monkeypatch, places, [n], own=(10, 12, 13))
    assert payload["chains"][dict(sections)[11]]["l"] == ["3:x-drainage:notice", "3:x-drainage:notice-ended", "3:x-river:whole"]
    assert [_says(payload, sections, 11, "CH", d)["s"] for d in (331, 401, 514, 515)] == ["closed", "check", "check", "closed"]
    assert _says(payload, sections, 10, "CH", 401)["s"] == "open"          # no notice there
    # not by size: Kuthai's place can hold more sections than the wider row
    order = S.chain_order({"w": 3, "n-ended": 3}, {"w": 1, "n-ended": 9})
    assert sorted(["w", "n-ended"], key=S.own_first(order, lambda lid: False)) == ["n-ended", "w"]
    assert sorted(["w", "n-ended"], key=S.own_first(order, lambda lid: lid == "w")) == ["w", "n-ended"]
    own, at = _bundle(monkeypatch, places, [n])
    assert _says(own, at, 11, "CH", 401)["s"] == "open"
    shut = [{**r, "take": 0, "may_target": False} for r in OPEN]
    payload, sections = _bundle(monkeypatch, places, [n], own=(10, 12, 13), rules=shut)
    assert _says(payload, sections, 11, "CH", 401)["s"] == "closed"


def test_a_dead_extent_beside_a_good_one_stops_the_reach_run(tmp_path):
    g, reg = _river()
    half = _places(tmp_path, {**PLACE, "extents": [*PLACE["extents"], {"op": "within", "area_id": "area:basin:999-"}]})
    with pytest.raises(ValueError, match="3:x-drainage:notice binds no water with extent 2"):
        D.resolve_notice_places(half, reg, g, outside=frozenset())


def test_the_reach_run_places_them_and_the_bundle_reads_them(monkeypatch, tmp_path):
    """The two wirings: `resolve_all(notice_places=)` writes their rows, `load_inputs` puts them in the entry files."""
    places = _places(tmp_path, PLACE)
    g, reg = _river()
    monkeypatch.setattr(D, "_slugs", lambda: ["3"])
    monkeypatch.setattr(E, "load", lambda *a, **k: _ef(_place(excludes=(), text="Whole river")))
    rows = D.resolve_all(reg, g, outside=frozenset(), closed_areas=[], tidal={}, notice_places=places)
    assert [r["location_id"] for r in rows if r["mapped"]] == ["3:x-drainage:notice", "3:x-drainage:notice-ended", "3:x-river:whole"]
    monkeypatch.setattr(NP, "load", lambda: places)
    monkeypatch.setattr(N, "load", lambda: [NOTICE])
    monkeypatch.setattr(D, "load_closed_areas", lambda: [])
    monkeypatch.setattr(D, "read", lambda run: iter(rows))
    from pipeline.regs.dfo_salmon.fetch import ALL_SLUGS
    from pipeline.regs.dfo_salmon.typed import FORMAT
    for s in ALL_SLUGS:
        (tmp_path / f"region-{s}.json").write_text(json.dumps({"typed_format": FORMAT, "locators": []}), encoding="utf-8")
    files, _feeds, placed = S.load_inputs(tmp_path, feed_dir=tmp_path)
    assert [x.location_id for x in files["3"].locations][-2:] == ["3:x-drainage:notice", "3:x-drainage:notice-ended"]
    assert placed == rows


def test_what_would_leave_the_water_open_unsaid_stops_the_build(tmp_path):
    places = _places(tmp_path, PLACE)
    ef, bound = {"3": _ef(_place())}, [{"location_id": p.location_id, "mapped": True} for p in places]
    for args, says in (((ef, places, [], bound), "no notice of notices.json closes it"),
                       ((ef, [], [NOTICE], bound), "which notice_places.json does not hold"),
                       ((ef, places, [NOTICE], []), "the reach run bound none of its water"),
                       (({}, places, [NOTICE], bound), "no DFO page for region 3")):
        with pytest.raises(N.NoticeError, match=says):
            NP.with_notices(*args)


def test_a_place_that_binds_no_water_stops_the_reach_run(tmp_path):
    g, reg = _river()
    lost = _places(tmp_path, {**PLACE, "extents": [{"op": "within", "area_id": "area:basin:999-"}]})
    with pytest.raises(ValueError, match="3:x-drainage:notice binds no water"):
        D.resolve_notice_places(lost, reg, g, outside=frozenset())


@pytest.mark.parametrize("change, says", [
    ({"location_id": "3:x-river:whole"}, "a place id is"), ({"location_id": "4:x:notice"}, "a place id is"),
    ({"extents": []}, "`extents` is empty"), ({"approved": ""}, "`approved` is empty"), ({"extra": 1}, "holds exactly"),
])
def test_a_place_out_of_shape_is_refused_by_name(tmp_path, change, says):
    with pytest.raises(N.NoticeError, match=says):
        _places(tmp_path, {**PLACE, **change})


def test_the_curated_places_and_notices_name_each_other():
    """Every place has its notice and every closing notice its place, in the owner's files."""
    places, closing = NP.load(), [n for n in N.load() if "closes" in n]
    assert {p.location_id.removesuffix(NP.ENDED) for p in places} == {n["closes"]["place"] for n in closing}
    assert all(isinstance(e, Extent) for p in places for e in p.binding.extents)


def _silver_salmon():
    """The real atlas steps on the river's own Freshwater Atlas lines: chains, graph, the curated cuts, the registry."""
    from pathlib import Path

    from shapely.geometry import LineString

    from pipeline.atlas.graph import cutting
    from pipeline.atlas.graph.blk_chains import FidRow, build_blk_chains
    from pipeline.atlas.graph.graph import build_section_geometries, build_stream_graph
    from pipeline.atlas.registry.build import build_registry
    from pipeline.atlas.splits.anchors import resolve_split_defs
    from pipeline.atlas.splits.sectionizer import split_graph_at
    from pipeline.atlas.splits.splits import load_split_defs
    from pipeline.tests import under_test
    doc = json.loads((Path(__file__).parent / "fixtures" / "silver_salmon_river.json").read_text(encoding="utf-8"))
    rows = []
    for r in (dict(zip(doc["fields"], x)) for x in doc["rows"]):
        line = LineString(r["coords"])
        down, up = cutting.blk_endpoints(line)
        rows.append(FidRow(fid=str(r["fid"]), blk=r["blk"], wsc=r["wsc"], edge_type=r["edge_type"], wbk=r["wbk"],
                           gnis_id=r["gnis_id"], gnis_name=r["gnis_name"], stream_order=r["order"],
                           stream_magnitude=r["magnitude"], down_m=r["down_m"], up_m=r["up_m"], geometry=line,
                           down_node=down, up_node=up, watershed_key=r["blk"]))
    kuthai, blks = "329409949", {r.blk for r in rows}
    chains = build_blk_chains(rows, {kuthai: "lake"})
    g = build_stream_graph(chains, rows, {kuthai: "lake"}, {kuthai: "Kuthai Lake"})
    unplaced: list = []
    defs = [d for d in load_split_defs(str(under_test.curated().waters.cuts)) if "kuthai_lake" in d.id]
    split_graph_at(g, build_section_geometries(chains, rows, {kuthai: "lake"}), resolve_split_defs(defs, chains, unplaced=unplaced))
    assert (len(defs), unplaced, len(blks)) == (2, [], 2)
    return g, build_registry(g, pinned={}, source=None)


def test_silver_salmon_river_is_closed_from_its_mouth_to_and_including_kuthai_lake_and_no_further(monkeypatch):
    """The creek between the lake and the river has no name, so the registry holds no item for it (`with_unnamed_lines`)."""
    from pipeline.atlas.splits import pfma_drainage
    monkeypatch.setattr(pfma_drainage, "basin_areas", lambda *a, **kw: {})
    g, reg = _silver_salmon()
    place = [p for p in NP.load() if p.water == "Silver Salmon River and Kuthai Lake"]
    rows = D.resolve_notice_places(place, reg, g, outside=frozenset())
    assert [r["sections"] for r in rows] == [rows[0]["sections"]] * 2       # the place and its `-ended` twin
    shut = set(rows[0]["sections"])

    def km(name):
        """(the part of the line that is closed, the part that is not), in km from its mouth"""
        on = [n for n in g.nodes.values() if n.kind.value == "stream" and (n.display_name or "a creek with no name") == name]
        return [(round(min(n.down_m for n in ns) / 1000, 1), round(max(n.up_m for n in ns) / 1000, 1))
                for ns in ([n for n in on if n.node_id in shut], [n for n in on if n.node_id not in shut])]
    # 25.1 km on the atlas's own line: the fixture's is thinned, so a little shorter
    assert km("Silver Salmon River") == [(0.0, 24.7), (24.7, 44.0)]
    assert km("a creek with no name") == [(0.0, 0.4), (4.0, 10.8)]
    assert [n.display_name for n in g.nodes.values() if n.kind.value == "lake" and n.node_id in shut] == ["Kuthai Lake"]
    assert not any(i.startswith("blk:") for i in reg)                        # the item lives in the reach run only


@pytest.mark.parametrize("extent, unknown", [
    ({"op": "whole", "item_ids": ["blk:999", "gnis:1"]}, "blk:999"), ({"op": "whole", "item_ids": ["gnis:1", "gnis:2"]}, "gnis:2"),
    ({"op": "whole", "item_id": "blk:999"}, "blk:999"),
])
def test_a_place_that_names_a_water_the_atlas_has_not_stops_the_run(tmp_path, extent, unknown):
    """Beside waters that bind it would only be skipped, and read open with nothing saying so."""
    g, reg = _river()
    with pytest.raises(ValueError, match=f"the fishery notice place 3:x-drainage:notice names {unknown}, and the atlas has no such water"):
        D.resolve_notice_places(_places(tmp_path, {**PLACE, "extents": [extent]}), reg, g, outside=frozenset())


def test_an_unnamed_line_gets_its_stream_sections_only_and_a_named_water_keeps_its_item(tmp_path):
    g, reg = _river()
    blk = next(n.blk for n in g.nodes.values() if n.kind.value == "stream")
    place = _places(tmp_path, {**PLACE, "extents": [{"op": "whole", "item_ids": [f"blk:{blk}", "gnis:1"]}]})
    got = D.with_unnamed_lines(place, reg, g)
    streams = {n.node_id for n in g.nodes.values() if n.blk == blk and n.kind.value == "stream"}
    assert (set(got) - set(reg), set(got[f"blk:{blk}"].section_ids)) == ({f"blk:{blk}"}, streams)
    assert got["gnis:1"] is reg["gnis:1"]


def test_the_days_a_notice_leaves_out_read_check_dfo_at_the_second_place(tmp_path):
    """(T2147) They are the days after it runs out: "Opens Apr 1" on Kuthai Lake was the end of FN0780, no opening of DFO's."""
    places = _places(tmp_path, PLACE)
    bound = [{"location_id": p.location_id, "mapped": True} for p in places]
    rules = lambda n: [x.notice_rules for x in NP.with_notices({"3": _ef(_place())}, places, [n], bound)["3"].locations[-2:]]
    (shut,), (over,) = rules(NOTICE)
    assert "check" not in shut
    assert over == {**shut, "ended": True, "check": "this DFO fishery notice has ended and the app has no new one yet (it ended 2027-03-31)"}
    assert rules({**NOTICE, "from": "2026-04-01"})[1] is None              # a whole year: no day reaches it


def test_a_known_closure_stays_closed_behind_an_ended_notice(tmp_path):
    """(T2147) On the days a notice leaves out, its fish read "check DFO" only where the page would open them: the region's own
    closure of sockeye, pink and chum stays "closed" (Kuthai Lake, April 1 to May 14). The release's build (`verdict_on`), the
    live feed (`live.compose`) and the answering place agree. MUTATION: `speaker` or `verdict_on` without the wider closure."""
    from pipeline.deliver.salmon_who import answering_places
    from pipeline.regs.dfo_salmon import live as L
    places = _places(tmp_path, PLACE)
    bound = [{"location_id": p.location_id, "mapped": True} for p in places]
    n = {**NOTICE, "from": "2026-05-15", "to": "2027-03-31", "closes": {**NOTICE["closes"], "species": ["SA"]}}
    main, over = NP.with_notices({"3": _ef(_place())}, places, [n], bound)["3"].locations[-2:]
    row = lambda sp, **kw: {"rule_id": f"r{sp}", "type": "retention_limit", "species": sp, "verbatim": f"row {sp}", **kw}
    region = [row(["CH", "CO"], take=4, may_target=True), row(["SK", "PK", "CM"], take=0, may_target=False)]
    lids = ["3:x-drainage:notice", "3:x-drainage:notice-ended", "3:a:region"]
    chain = [main.notice_rules, over.notice_rules, region]
    day = S.DAYS.index(419)
    want = {"CH": "check", "CO": "check", "SK": "closed", "PK": "closed", "CM": "closed"}
    assert {sp: S.verdict_on(chain, sp, S.DAYS[day])["s"] for sp in S.SPECIES} == want
    verdicts, gears = S._Interner(), S._Interner()
    verdicts(S.NOT_LISTED)
    locs = {lid: L.location_calendar(rules, verdicts, gears) for lid, rules in zip(lids, chain)}
    got = L.compose(lids, locs, verdicts.items, gears=gears.items, gear_intern=gears)
    assert {sp: verdicts.items[L._at(got["sp"][k], day)]["s"] for k, sp in enumerate(S.SPECIES)} == want
    assert got["sp"] == S.chain_calendar(chain, verdicts, gears)["sp"]
    who = answering_places(got["sp"], [locs[l]["sp"] for l in lids], None, lambda c, o: c == max(o, 0), gives=lambda i, _v: L.is_ended(lids[i]),
                            shut=lambda v: verdicts.items[v]["s"] == "closed")
    assert {sp: lids[L._at(who[k], day)] for k, sp in enumerate(S.SPECIES)} == {
        sp: lids[1] if s == "check" else lids[2] for sp, s in want.items()}
    # two notices over on one water: the closure behind both still stands, in the build and in the feed
    two, tl = [over.notice_rules, *chain[1:]], ["3:y-drainage:notice-ended", *lids[1:]]
    twice = L.compose(tl, {**locs, tl[0]: locs[lids[1]]}, verdicts.items, gears=gears.items, gear_intern=gears)
    assert twice["sp"] == S.chain_calendar(two, verdicts, gears)["sp"]
    assert verdicts.items[L._at(twice["sp"][S.SPECIES.index("SK")], day)]["s"] == "closed"
    # nothing wider says anything: the notice's own "check DFO" stands
    assert S.verdict_on(chain[:2], "SK", S.DAYS[day])["s"] == "check"
