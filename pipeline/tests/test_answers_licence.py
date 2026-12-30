"""The licence answer (`pipeline.deliver.answers.licence`) — consumer Stage 7.7, gap G5.

1. RULINGS on a hand-made corpus, each mutation-pinned: who matches, an exemption frees its
   documents, a restating record reads the restated one's `who` / `satisfied_by` / `water`, a
   requirement for the other kind of water drops out, a superior authority displaces (and its
   displaced requirements sell nothing, decision L2), an alternative is another path, prices pick
   the annual price written for the angler first.
2. THE LIVE BUNDLE: a licence key's answer is every one of its sections' answer (the key decides
   it); the 60 profiles answer as the book says for the basic licence, the under-16 non-resident
   and the status First Nations exemption.
"""
from __future__ import annotations

import random

import pytest

from pipeline.deliver.answers import licence as L
from pipeline.tests.conftest import need, BUNDLE_HINT

P = {d: v[0] for d, v in L.PROFILE_DIMS}          # resident, 16+, not guided, no status


def corpus(**recs) -> L.Corpus:
    rs = {k: dict(v, kind=v.get("kind", "requirement")) for k, v in recs.items()}
    return L.Corpus(records=rs, index={k: i for i, k in enumerate(sorted(rs))},
                    requirements={k: r for k, r in rs.items() if r["kind"] == "requirement"},
                    exemptions=sorted((k, r) for k, r in rs.items() if r["kind"] == "exemption"),
                    alternatives=sorted((k, r) for k, r in rs.items()
                                        if r["kind"] == "alternative"),
                    terms=sorted((k, r) for k, r in rs.items() if r["kind"] == "licence_terms"))


BASIC = {"doing": {"act": "fishing"}, "who": {"age": ["16_plus"]},
         "satisfied_by": [{"hold": ["basic_licence"]}]}
TERMS = {"kind": "licence_terms", "document": "basic_licence", "sold": "per_licence_year",
         "fees_cad": {"resident": 41.15, "non_resident": 62.87}}
SENIOR = {"kind": "licence_terms", "document": "basic_licence", "sold": "per_licence_year",
          "fees_cad": {"resident": 5.71}, "who": {"residency": ["resident"],
                                                  "status": ["aged_65_plus"]}}


def h(*keys, displaced=None, desig=()):
    displaced = displaced or {}
    return {"holds": [k for k in keys if k not in displaced], "rows": list(keys),
            "displaced": displaced, "_desig": list(desig)}


def test_profiles_are_sixty_and_indexed_by_arithmetic():
    ps = L.profiles()
    assert len(ps) == 60 and len({tuple(p.values()) for p in ps}) == 60
    assert [L.profile_index(p) for p in ps] == list(range(60))
    assert any(p["status"] == "metis" for p in ps)


def test_who_paths_exemptions_and_prices():
    C = corpus(**{"zp:b#basic": BASIC, "zp:f#annual": TERMS, "zp:f#senior": SENIOR,
                  "zp:b#ibr": {"kind": "exemption", "who": {"status": ["indian_bc_resident"]},
                               "documents": ["basic_licence"]}})
    ref = C.index.__getitem__
    got = L.documents(C, h("zp:b#basic"), [], P, ref)
    assert [d["doc"] for d in got["documents"]] == ["basic_licence"]
    assert got["documents"][0]["prices"] == {"year": 41.15} and not got["none_needed"]
    senior = L.documents(C, h("zp:b#basic"), [], dict(P, status="aged_65_plus"), ref)
    assert senior["documents"][0]["prices"]["year"] == 5.71       # written for them, first
    young = L.documents(C, h("zp:b#basic"), [], dict(P, age="under_16"), ref)
    assert young["documents"] == [] and young["none_needed"] and young["others"]
    ibr = L.documents(C, h("zp:b#basic"), [], dict(P, status="indian_bc_resident"), ref)
    assert ibr["documents"] == [] and ibr["none_needed"]
    assert ibr["exempt"]["from"] == ["basic_licence"]
    assert ibr["requirements"][0]["paths"] == [{"need": [], "freed": ["basic_licence"]}]
    metis = L.documents(C, h("zp:b#basic"), [], dict(P, status="metis"), ref)
    assert metis == got                                             # decision L5


def test_an_angler_the_first_way_frees_needs_no_licence_where_another_licence_would_do_too():
    """(T1280) The Yukon border waters: a Yukon licence is valid beside the B.C. one. A status First Nations resident needs
    neither. MUTATIONS: everyone else still needs one of the two; an under-16 visitor's adult or licence is still a need."""
    yukon = {"kind": "alternative", "alternative_to": {"entry_id": "zp:b", "id": "basic"},
             "satisfied_by": [{"hold": ["yukon_angling_licence"]}]}
    C = corpus(**{"zp:b#basic": BASIC, "zp:f#annual": TERMS, "w:y#yukon": yukon,
                  "zp:b#ibr": {"kind": "exemption", "who": {"status": ["indian_bc_resident"]}, "documents": ["basic_licence"]},
                  "zp:b#visitor": {"doing": {"act": "fishing"}, "who": {"age": ["under_16"]},
                                   "satisfied_by": [{"hold": ["basic_licence"], "accompanied_by": {"holding": "x"}},
                                                    {"hold": ["basic_licence"], "as": {"age": ["16_plus"]}}]}})
    ref, alts = C.index.__getitem__, [("w:y#yukon", yukon)]
    ibr = L.documents(C, h("zp:b#basic"), alts, dict(P, status="indian_bc_resident"), ref)
    assert ibr["none_needed"] and ibr["documents"] == [] and len(ibr["requirements"][0]["paths"]) == 2
    other = L.documents(C, h("zp:b#basic"), alts, P, ref)
    assert not other["none_needed"] and [o["need"] for o in other["documents"][0]["or"]] == [["yukon_angling_licence"]]
    young = L.documents(C, h("zp:b#visitor"), [], dict(P, age="under_16", status="indian_bc_resident"), ref)
    assert not young["none_needed"]


def test_restates_reads_the_restated_obligation_and_its_water():
    C = corpus(**{"zp:c#cwl": {"doing": {"act": "fishing"}, "who": {"age": ["16_plus"]},
                               "water": "stream", "on": "classified_period",
                               "satisfied_by": [{"hold": ["classified_waters_licence"]}]},
                  "z4:c#cwl": {"doing": {"act": "fishing"}, "on": "classified_period",
                               "restates": {"entry_id": "zp:c", "id": "cwl"}}})
    r = L._resolved(C, "z4:c#cwl")
    assert r["who"] == {"age": ["16_plus"]} and r["water"] == "stream"
    assert r["satisfied_by"] == [{"hold": ["classified_waters_licence"]}]


def test_superior_authority_displaces_and_sells_nothing():
    C = corpus(**{"zp:b#basic": BASIC,
                  "zp:s#park": {"doing": {"act": "fishing"}, "authority": "superior",
                                "satisfied_by": [{"hold": ["national_park_permit"]}]}})
    ref = C.index.__getitem__
    got = L.documents(C, h("zp:b#basic", "zp:s#park",
                           displaced={"zp:b#basic": ["zp:s#park"]}), [], P, ref)
    assert [d["doc"] for d in got["documents"]] == ["national_park_permit"]
    basic = next(x for x in got["requirements"] if x["req"] == ref("zp:b#basic"))
    assert basic["displaced_by"] == [ref("zp:s#park")]
    # mutation: without the displacement the provincial licence is sold too
    both = L.documents(C, h("zp:b#basic", "zp:s#park"), [], P, ref)
    assert {d["doc"] for d in both["documents"]} == {"basic_licence", "national_park_permit"}


def test_li13_a_classified_waters_term_rides_on_the_water_and_angler_it_concerns():
    """RULINGS Li13 (owner 2026-11-12, T670 G7): each classified water's Licence tab lists the p.7 terms that apply to
    it. The answer carries them as the Classified Waters Licence requirement's `terms` (export licensing indexes): a
    term rides only for the angler its `who` names, and only where a designation in force has its class and unit —
    the Kootenay booking on the Wigwam, never on another Class II water; the Dean draw on Class I - Main only. A term
    carrying a fee is the price list's (p.5), never a term row."""
    cwl = {"doing": {"act": "fishing"}, "who": {"age": ["16_plus"]}, "on": "classified_period",
           "satisfied_by": [{"hold": ["classified_waters_licence"]}]}
    T = {"kind": "licence_terms", "document": "classified_waters_licence"}
    nr = {"guidance": ["non_guided"], "residency": ["non_resident", "non_resident_alien"]}
    C = corpus(**{"zp:c#cwl": cwl,
                  "zp:c#booking": dict(T, classified="II", units=["wigwam_river"], allocation="booking", who=nr),
                  "zp:c#per_day": dict(T, sold="per_day", max_consecutive_days=8, who=nr),
                  "zp:c#resident": dict(T, covers="every_unit", who={"residency": ["resident"]}),
                  "z5:d#draw": dict(T, classified="I", units=["dean_main"], allocation="draw",
                                    who={"guidance": ["non_guided"], "residency": ["non_resident_alien"]}),
                  "zp:f#day_fee": dict(T, classified="II", sold="per_day",
                                       fees_cad={"non_resident": 22.86, "non_resident_alien": 22.86})})
    ref = C.index.__getitem__
    wigwam = [{"classified": "II", "unit": "wigwam_river"}]
    elk = [{"classified": "II", "unit": "elk_river"}]
    dean_main, dean_upper = [{"classified": "I", "unit": "dean_main"}], [{"classified": "II", "unit": "dean_upper"}]

    def terms(desig, **who):
        got = L.documents(C, h("zp:c#cwl", desig=desig), [], dict(P, **who), ref)
        return sorted(k for k in C.index if ref(k) in (got["requirements"][0].get("terms") or []))

    visitor = {"residency": "non_resident"}
    assert terms(wigwam, **visitor) == ["zp:c#booking", "zp:c#per_day"]
    assert terms(wigwam) == ["zp:c#resident"]                                   # a resident: the annual licence only
    assert terms(wigwam, guidance="guided", **visitor) == []                    # who: non-guided only
    assert terms(elk, **visitor) == ["zp:c#per_day"]                            # mutation: another Class II unit
    alien = {"residency": "non_resident_alien"}
    assert terms(dean_main, **alien) == ["z5:d#draw", "zp:c#per_day"]
    assert terms(dean_upper, **alien) == ["zp:c#per_day"]                       # mutation: the draw is Class I - Main


def test_an_alternative_is_another_path():
    C = corpus(**{"zp:b#basic": BASIC,
                  "r6:m#yukon": {"kind": "alternative",
                                 "alternative_to": {"entry_id": "zp:b", "id": "basic"},
                                 "satisfied_by": [{"hold": ["yukon_angling_licence"]}]}})
    ref = C.index.__getitem__
    got = L.documents(C, h("zp:b#basic"), C.alternatives, P, ref)
    paths = got["requirements"][0]["paths"]
    assert paths == [{"need": ["basic_licence"]},
                     {"need": ["yukon_angling_licence"], "alt": ref("r6:m#yukon")}]


# --------------------------------------------------------------------------------------------
# The live bundle
# --------------------------------------------------------------------------------------------

@pytest.fixture(scope="module")
def live(request):
    from pipeline.deliver.answers import common
    p = common.bundle_path()
    need(request, "bundle", p, BUNDLE_HINT)
    db = common.connect(p)
    yield p, db, L.corpus(db)
    db.close()


def _keys(db) -> dict:
    """{LicenceKey: [the lowest section of each part carrying it]} — off the bundle's parts."""
    from pipeline.deliver.bundle.derived import parts
    sleepy, alien = L.keyed_sets(db)
    out: dict = {}
    for ps in parts(db).values():
        for p in ps:
            if p.set_id is not None:
                out.setdefault(L.part_licence_key(p, sleepy, alien), []).append(p.rep_sid)
    return {k: sorted(v) for k, v in out.items()}


@pytest.mark.needs_bundle
def test_the_key_decides_the_answer(live):
    """`requirements_in_force` asked at a section of any part with one licence key gives that
    key's answer."""
    from pipeline.deliver.calendar import month_day
    path, db, C = live
    K = _keys(db)
    rnd = random.Random(7)
    checked = 0
    for key, sids in K.items():
        for sid in rnd.sample(sids, min(3, len(sids))):
            for day in (20, 120, 200, 320):
                md = month_day(day)
                a = L.holds(db, C, sids[0], md)
                b = L.holds(db, C, sid, md)
                a.pop("_desig"), b.pop("_desig")
                assert a == b, (key, sid, md)
                checked += 1
    assert checked > 500


@pytest.mark.needs_bundle
def test_live_profiles_answer_as_the_book_says(live):
    """Basic licence for a resident 16+ (p.5), none for a resident under 16, an accompanied path
    for a non-resident under 16, nothing for a status First Nations person living in B.C.
    (exempt from every licence and stamp, p.5)."""
    path, db, C = live
    K = _keys(db)
    ref = C.index.__getitem__
    from pipeline.deliver.calendar import month_day
    key = next(k for k in K if k.licensing_set is None and not k.province_except
               and not k.tidal)
    hh = L.holds(db, C, K[key][0], month_day(200))
    alts = L._alternatives_here(db, C, K[key][0])
    adult = L.documents(C, hh, alts, P, ref)
    assert adult["documents"][0]["doc"] == "basic_licence" and adult["documents"][0]["base"]
    assert adult["documents"][0]["prices"]["year"] > 0
    kid = L.documents(C, hh, alts, dict(P, age="under_16"), ref)
    assert kid["none_needed"] and not kid["documents"]
    visitor = L.documents(C, hh, alts, dict(P, age="under_16", residency="non_resident"), ref)
    u16 = next(x for x in visitor["requirements"]
               if any("accompanied_by" in p for p in x["paths"]))
    assert not visitor["none_needed"] and u16
    first = L.documents(C, hh, alts, dict(P, status="indian_bc_resident"), ref)
    assert first["none_needed"] and not first["documents"]


@pytest.mark.needs_bundle
def test_key_years_are_deterministic(live):
    path, db, C = live
    K = _keys(db)
    days, P_, contested = L.change_days(db), L.profiles(), L.contested_sets(db)
    keys = sorted(K, key=lambda k: str(k.as_list()))[:25]
    a = [L.key_year(db, C, k, K[k][0], days, P_, contested, C.index.__getitem__, {}) for k in keys]
    b = [L.key_year(db, C, k, K[k][0], days, P_, contested, C.index.__getitem__, {}) for k in keys]
    assert a == b and len(P_) == 60
    assert all(len(v["profiles"]) == 60 for y in a for v in y.values())



def test_the_stamp_period_is_one_answer():
    """T125 item 8 (answers 10): the classified-water steelhead stamp's period is `read.steelhead_stamp_period`; the
    requirement reader (`steelhead_period`) and the licence answer (`stamp_period`) both ask it, neither writes it.
    MUTATION: re-inline the `any(... steelhead_stamp_during ...)` in either and the source pin fails."""
    import inspect
    from pipeline.deliver.bundle import read as R
    spring = {"steelhead_stamp_during": {"when": {"dates": [{"from_month": 1, "from_day": 1, "to_month": 4,
                                                              "to_day": 30}]}}}
    assert [R.steelhead_stamp_period([spring], on) for on in ((3, 1), (7, 1))] == [True, False]
    assert R.steelhead_stamp_period([{"steelhead_stamp_during": {}}], (7, 1)) is True     # no `when`: all year
    assert R.steelhead_stamp_period([{}], (3, 1)) is False and R.steelhead_stamp_period([], (3, 1)) is False
    for fn in (R.requirements_in_force, L.holds):
        src = inspect.getsource(fn)
        assert "steelhead_stamp_period(" in src and "steelhead_stamp_during" not in src.split('"""')[-1], fn.__name__
