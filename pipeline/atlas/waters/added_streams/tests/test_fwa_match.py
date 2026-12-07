"""fwa_match — fuzzy, FWA-favouring classification of municipal lines against FWA streams."""

import pytest
from shapely.geometry import LineString

from pipeline.atlas.waters.added_streams.fwa_match import (_FwaIndex, classify, line_to_albers, match_features)
from pipeline.common.models import BlkChain


def _chain(blk, wsc, coords, gnis_name="Big River", gnis_id="111"):
    geom = line_to_albers(coords)
    return BlkChain(blk=blk, fwa_watershed_code=wsc, fids=(), geometry=geom,
                    mouth_measure=0.0, length_m=geom.length, name_tuples=(),
                    gnis_id=gnis_id, gnis_name=gnis_name)


# FWA mainstem: south (mouth) -> north, ~49.20 to 49.23
_FWA = _chain("1000", "100-100000", [(-123.0, 49.20), (-123.0, 49.23)])
_INDEX = _FwaIndex([_FWA])


def _muni(coords):
    return classify(line_to_albers(coords), _INDEX)


def test_exact_subset_is_duplicate():
    m = _muni([(-123.0, 49.205), (-123.0, 49.225)])       # lies on the FWA line, only part of it
    assert m.klass == "duplicate" and m.fwa_blk == "1000"


def test_offset_parallel_subset_is_duplicate_favour_fwa():
    m = _muni([(-123.00025, 49.205), (-123.00025, 49.225)])  # ~18 m east, parallel -> still FWA
    assert m.klass == "duplicate"


def test_extension_keeps_only_the_novel_tail():
    m = _muni([(-123.0, 49.21), (-123.0, 49.25)])         # hugs FWA then runs past its north end
    assert m.klass == "extension"
    assert m.fwa_blk == "1000" and m.fwa_wsc == "100-100000"
    assert m.clip3005 is not None and m.clip3005.length < m.line3005.length
    assert m.divergence is not None


def test_far_line_is_novel():
    m = _muni([(-122.5, 49.50), (-122.5, 49.52)])
    assert m.klass == "novel" and m.fwa_blk == ""


def test_named_line_partly_hugging_a_differently_named_fwa_is_novel():
    """Brackendale Creek regression. A NAMED municipal creek that runs along a DIFFERENTLY-named FWA stream
    for part of its length (partial coverage, mostly unique) is its OWN creek — not a duplicate of the FWA it
    merely hugs. Only a name match, or high (>= dup) coverage, makes it a duplicate."""
    dryden = _chain("1000", "100-100000", [(-123.0, 49.20), (-123.0, 49.24)], gnis_name="Dryden Creek")
    idx = _FwaIndex([dryden])
    # unique east -> onto Dryden (a mid-section overlap) -> back east unique; NEITHER end touches Dryden, so
    # it is not an end-tail extension, and only ~40% lies on the FWA.
    brack = line_to_albers([(-123.02, 49.205), (-123.0, 49.214),
                            (-123.0, 49.230), (-123.02, 49.238)])
    m = classify(brack, idx, muni_name="Brackendale Creek")
    assert m.klass == "novel", f"a differently-named, mostly-unique creek is novel, got {m.klass}"
    assert m.clip3005 is not None and m.clip3005.length < brack.length, "keeps only the unique reach"
    assert classify(brack, idx, muni_name="Dryden Creek").klass == "duplicate", "same name -> a re-draw"


def test_name_conflict_candidate_fwa_boss():
    feats = [{"type": "Feature", "properties": {"name": "Local Creek"},
              "geometry": {"type": "LineString", "coordinates": [(-123.0, 49.205), (-123.0, 49.225)]}}]
    _, cands, report = match_features(feats, [_FWA])
    assert len(cands) == 1
    c = cands[0]
    assert c.name == "Local Creek" and c.conflict and not c.display   # FWA named -> alias, not label
    assert c.target_blk == "1000" and c.target_gnis == "111"
    assert report["name_conflicts"]


def test_unnamed_fwa_gets_display_candidate():
    fwa_unnamed = _chain("2000", "100-200000", [(-123.0, 49.20), (-123.0, 49.23)],
                         gnis_name="", gnis_id="")
    feats = [{"type": "Feature", "properties": {"name": "Hidden Creek"},
              "geometry": {"type": "LineString", "coordinates": [(-123.0, 49.205), (-123.0, 49.225)]}}]
    _, cands, _ = match_features(feats, [fwa_unnamed])
    assert cands and cands[0].display and not cands[0].conflict     # FWA unnamed -> municipal can label


# T1437 (owner 2026-12-06): a named, non-Trib line that runs on an UNNAMED FWA line for part of its length keeps only
# its own reach and puts its name on the FWA line, within the owner's limits (`fwa_match._OWN_REACH_*`). Shapes mirror
# the dry run's cases: lon 0.001 deg is ~73 m here, lat 0.001 deg ~111 m.
_UNNAMED = _chain("2000", "900-200000", [(-123.0, 49.20), (-123.0, 49.23)], gnis_name="", gnis_id="")


def _hugging(west_leg_deg: float):
    """Own course from the west (``west_leg_deg`` of longitude), ~890 m along the unnamed FWA line 6 m off it, then
    ~2.5 km of its own course east. The FWA line runs on ~780 m past the point where they part (no extension)."""
    return line_to_albers([(-122.99992 - west_leg_deg, 49.215), (-122.99992, 49.215),
                           (-122.99992, 49.223), (-122.965, 49.223)])


def test_thunderbird_keeps_its_own_reach_and_names_the_unnamed_fwa_line():
    from pipeline.atlas.waters.added_streams.fwa_match import _longest_run, _OWN_REACH_MIN_RUN
    line = _hugging(0.0027)                       # ~200 m lead, ~150 m of it off every FWA line (Thunderbird: 150 m)
    m = classify(line, _FwaIndex([_UNNAMED]), tol=30.0, muni_name="Thunderbird Creek")
    assert m.covered < 0.30 and _longest_run(line, _UNNAMED.geometry, 30.0) >= _OWN_REACH_MIN_RUN
    assert m.klass == "novel" and m.name_blk == "2000"
    assert m.clip3005 is not None and 2400 < m.clip3005.length < 2600, "only the eastern reach is kept"
    assert m.clip3005.distance(_UNNAMED.geometry) <= 31.0, "the kept reach starts where it parts from the FWA line"


@pytest.mark.parametrize("name, west_leg_deg", [("Gray Creek", 0.0093), ("Little Stawamus Creek", 0.0195)])
def test_the_200m_cap_keeps_a_line_whole(name, west_leg_deg):
    """Gray Creek (629 m) and Little Stawamus Creek (1,373 m) would lose that much of their own course: kept whole."""
    m = classify(_hugging(west_leg_deg), _FwaIndex([_UNNAMED]), tol=30.0, muni_name=name)
    assert m.klass == "novel" and m.name_blk == "" and m.clip3005 is None


def test_a_trib_line_stays_whole():
    m = classify(_hugging(0.0027), _FwaIndex([_UNNAMED]), tol=30.0, muni_name="Thunderbird Creek Trib 1")
    assert m.klass == "novel" and m.name_blk == "" and m.clip3005 is None


def test_a_named_fwa_line_is_not_renamed():
    named = _chain("2000", "900-200000", [(-123.0, 49.20), (-123.0, 49.23)], gnis_name="Meighan Creek")
    m = classify(_hugging(0.0027), _FwaIndex([named]), tol=30.0, muni_name="Thunderbird Creek")
    assert m.name_blk == ""


def test_match_features_emits_the_name_onto_the_unnamed_fwa_line():
    from shapely.ops import transform
    from pyproj import Transformer
    back = Transformer.from_crs("EPSG:3005", "EPSG:4326", always_xy=True)
    coords = list(transform(back.transform, _hugging(0.0027)).coords)
    feats = [{"type": "Feature", "properties": {"name": "Thunderbird Creek"},
              "geometry": {"type": "LineString", "coordinates": coords}}]
    _, cands, _ = match_features(feats, [_UNNAMED], tol=30.0)
    assert [(c.name, c.target_blk, c.display) for c in cands] == [("Thunderbird Creek", "2000", True)]


# ---- T1437 limits, each just inside and just outside (review: a changed limit must fail a test). Shapes are drawn in
# EPSG:3005 metres beside an unnamed FWA line A along y = 0; the build's tol is 30 m, its wide band 50 m.
def _a3005(blk, coords, name=""):
    g = LineString(coords)
    return BlkChain(blk=blk, fwa_watershed_code="900-200000", fids=(), geometry=g, mouth_measure=0.0,
                    length_m=g.length, name_tuples=(), gnis_id="", gnis_name=name)


def _simple(run_on_a: float, thrown: float = 0.0):
    """``thrown`` m of own course beyond the wide band, up to A; ``run_on_a`` m along A 6 m off it; then 2.5 km away."""
    pts = ([(0, -(50 + thrown))] if thrown else []) + [(0, 6), (run_on_a, 6), (run_on_a, 2500)]
    return LineString(pts), _FwaIndex([_a3005("2000", [(-2000, 0), (run_on_a + 3000, 0)])])


def _split(piece: float, k: int, exc: int, far: float):
    """220 m along A, then ``k`` pieces of ``piece`` m 40 m off A (outside tol, inside wide) split by V-dips into
    tol, then ``exc`` excursions of ``far`` m 60 m off A, each beside its own unnamed FWA line (so nothing is thrown
    away and A stays the best match). The kept reach is the longest piece: a small share of a long line."""
    pts, x, bs = [(0, 6), (220, 6), (230, 40)], 230, []
    def dip():
        nonlocal x
        pts.extend([(x + 3, 29), (x + 6, 40)]); x += 6
    for _ in range(k):
        pts.append((x + piece, 40)); x += piece; dip()
    for i in range(exc):
        pts.extend([(x + 10, 60), (x + 10 + far, 60), (x + 20 + far, 40)])
        bs.append(_a3005(str(3000 + i), [(x, 80), (x + far + 20, 80)])); x += 20 + far; dip()
    return LineString(pts), _FwaIndex([_a3005("2000", [(-2000, 0), (x + 3000, 0)])] + bs)


def _fires(line_idx) -> bool:
    line, idx = line_idx
    m = classify(line, idx, tol=30.0, muni_name="Test Creek")
    assert m.klass == "novel"
    return m.name_blk == "2000"


def test_limits_are_the_owners_picks():
    """Owner 2026-12-06. `_OWN_REACH_MIN_M` (100 m) cannot bind on its own: a run >= 200 m under 30 % covered makes
    the line > 667 m, so 15 % of it is already > 100 m. Only this pin holds it."""
    from pipeline.atlas.waters.added_streams import fwa_match as fm
    assert (fm._OWN_REACH_MIN_RUN, fm._OWN_REACH_MIN_M, fm._OWN_REACH_MIN_FRAC, fm._OWN_REACH_MAX_DISCARD) \
        == (200.0, 100.0, 0.15, 200.0)


@pytest.mark.parametrize("run_on_a, fires", [(160, False), (190, True)])   # runs of 184 m and 214 m
def test_limit_run_200m(run_on_a, fires):
    assert _fires(_simple(run_on_a)) is fires


@pytest.mark.parametrize("thrown, fires", [(180, True), (220, False)])
def test_limit_thrown_away_200m(thrown, fires):
    assert _fires(_simple(400, thrown)) is fires


@pytest.mark.parametrize("shape, fires", [((200, 3, 5, 100), False),      # kept reach 221 m = 12.5 % of 1,761 m
                                          ((290, 2, 4, 130), True)])      # kept reach 311 m = 18.6 % of 1,671 m
def test_limit_kept_share_15pct(shape, fires):
    assert _fires(_split(*shape)) is fires


def test_limit_kept_100m():
    """A kept reach of 141 m (15.5 % of 908 m) is kept: the floor is 100 m, not more."""
    assert _fires(_split(120, 1, 4, 60))
