"""RUN TIMING (T162, data only): the parsed PSF + DFO timings (`pipeline.runtiming.parse`, `timing.json`). Synthetic
NuSEDS rows, plus the committed timing file's own invariants. Integration plan: pipeline/runtiming/README.md.
"""
from __future__ import annotations

import pytest

from pipeline.runtiming import parse as P
from pipeline.runtiming.timing import CREDIT, SLOTS, read_timing, slot_of


# ---- the parse ------------------------------------------------------------------------------------------------------

def test_dates_read_on_the_common_year_and_seasons_start_in_march():
    assert P.nuseds_day("01-JAN-02") == 0
    assert P.nuseds_day("01-MAR-02") == 59
    assert P.nuseds_day("29-FEB-04") == P.nuseds_day("28-FEB-04") == 58
    assert P.nuseds_day("") is None and P.nuseds_day("garbage") is None
    assert P.fmt_day(P.nuseds_day("10-AUG-02")) == "Aug 10"
    assert P.season(59) == 0 and P.unseason(0) == 59


def test_a_survey_year_runs_from_its_first_stated_date_to_its_last():
    # arrival missing: start of spawning starts it; end of spawning missing: the peak's end ends it
    row = {"START_SPAWN_DT_FROM": "22-OCT-02", "PEAK_SPAWN_DT_FROM": "13-NOV-02", "PEAK_SPAWN_DT_TO": "19-NOV-02"}
    a, b, pk = P.year_window(row)
    assert (P.fmt_day(P.unseason(a)), P.fmt_day(P.unseason(b)), P.fmt_day(P.unseason(pk))) == \
        ("Oct 22", "Nov 19", "Nov 13")
    # a chum year crossing New Year is one season, not a 300-day span
    a, b, _ = P.year_window({"STREAM_ARRIVAL_DT_FROM": "06-OCT-90", "END_SPAWN_DT_TO": "15-JAN-91"})
    assert b - a == 101
    # an end before its start, or a span past MAX_SPAN_DAYS, is a typo: no year
    assert P.year_window({"STREAM_ARRIVAL_DT_FROM": "01-SEP-02", "END_SPAWN_DT_TO": "01-AUG-02"}) is None
    assert P.year_window({"PEAK_SPAWN_DT_TO": "01-AUG-02"}) is None


def test_the_presence_curve_is_the_share_of_years_in_each_pentad():
    sep1 = P.season(P.nuseds_day("01-SEP-00"))
    c = P.presence_curve([(sep1, sep1 + 4), (sep1, sep1 + 9)])
    p = P.nuseds_day("01-SEP-00") // 5
    assert len(c) == 73 and c[p] == 100 and c[p + 1] == 100 and c[p + 2] == 50 and sum(c) == 250


def nuseds(gfe, sp, year, run="", fwa="100-064535-057628-000000", arrive="15-SEP", end="30-SEP", **kw):
    yy = f"{year % 100:02d}"
    return {"GFE_ID": gfe, "SPECIES": sp, "ANALYSIS_YR": str(year), "RUN_TYPE": run, "FWA_WATERSHED_CDE": fwa,
            "WATERBODY": kw.get("name", "CHILLIWACK RIVER"), "STREAM_ARRIVAL_DT_FROM": f"{arrive}-{yy}",
            "END_SPAWN_DT_TO": f"{end}-{yy}", "PEAK_SPAWN_DT_FROM": kw.get("peak", "") and f"{kw['peak']}-{yy}"}


def test_dfo_records_need_three_dated_years_and_keep_runs_and_brood_lines_apart():
    rows = [nuseds("1", "Coho", y) for y in (2001, 2002, 2003)]
    rows += [nuseds("1", "Chinook", y, run="FALL", peak="20-SEP") for y in (2001, 2002, 2003)]
    rows += [nuseds("1", "Chinook", y, run="SUMMER", arrive="05-JUN", end="30-AUG") for y in (2001, 2002, 2003)]
    rows += [nuseds("1", "Pink", y) for y in (2001, 2003, 2005, 2002)]          # three odd years, one even
    rows += [nuseds("1", "Sockeye", y) for y in (2001, 2002)]                   # two years: an anecdote
    rows += [nuseds("9", "Coho", y) for y in (2001, 2002, 2003)]                # an aggregate site: not a place
    rows += [nuseds("2", "Steelhead", y) for y in (2001, 2002, 2003)]           # not DFO's to time
    rows += [nuseds("3", "Coho", y, fwa="999-999999-000000") for y in (2001, 2002, 2003)]   # FWA's "no code"
    sites = {"1": (-121.7, 49.1, "Stream"), "9": (-121.7, 49.1, "Stream Aggregate")}
    out, rep = P.dfo_records(rows, sites)
    got = sorted((r["slot"], r["label"], r["years"], r["window"], r["peak"]) for r in out)
    assert got == [("Chinook", "fall", 3, ["Sep 15", "Sep 30"], "Sep 20"),
                   ("Chinook", "summer", 3, ["Jun 5", "Aug 30"], None),
                   ("Coho", None, 3, ["Sep 15", "Sep 30"], None),
                   ("Pink (odd)", None, 3, ["Sep 15", "Sep 30"], None)]
    assert {r["name"] for r in out} == {"Chilliwack River"}
    assert {r["wsc"] for r in out} == {"100-064535-057628"}
    assert all((r["lon"], r["lat"], r["site_kind"]) == (-121.7, 49.1, "Stream") for r in out)
    assert rep["records"] == 4 and rep["under_3_years"] == 2           # sockeye, and the single even pink year


def test_t1846_a_peak_is_inside_its_own_dates():
    """Keith River's coho: a peak was written down in late years only, after the middle last day of all years."""
    early = [nuseds("1", "Coho", y, arrive="21-SEP", end="20-OCT") for y in (2001, 2002, 2003, 2004)]
    late = [nuseds("1", "Coho", y, arrive="01-OCT", end="15-NOV", peak="31-OCT") for y in (2005, 2006, 2007)]
    sites = {"1": (-121.7, 49.1, "Stream")}
    said = lambda rows: [(r["window"], r["peak"], r["years"]) for r in P.dfo_records(rows, sites)[0]]  # noqa: E731
    assert said(early + late) == [(["Oct 1", "Nov 15"], "Oct 31", 7)]        # both from the three years that hold a peak
    assert said(early + late[:2]) == [(["Sep 21", "Oct 20"], None, 6)]       # two such years: an anecdote, no peak said
    inside = [nuseds("1", "Coho", y, arrive="21-SEP", end="20-OCT", peak="05-OCT") for y in (2005,)]
    assert said(early + inside) == [(["Sep 21", "Oct 20"], "Oct 5", 5)]      # a peak inside the dates of all years: as before


def test_a_psf_curve_is_scaled_to_its_own_peak_and_a_trace_never_rounds_away():
    assert P.scaled([0, 0.001, 5, 10, 0]) == [0, 1, 50, 100, 0]
    with pytest.raises(ValueError):
        P.scaled([0, 0])


def test_slots_split_pink_by_brood_line_and_nothing_else():
    assert slot_of("Pink", "even") == "Pink (even)" and slot_of("Pink", year=2025) == "Pink (odd)"
    assert slot_of("Sockeye", "river-type") == "Sockeye"
    with pytest.raises(ValueError):
        slot_of("Pink")
    assert SLOTS == ("Chinook", "Chum", "Coho", "Pink (even)", "Pink (odd)", "Sockeye", "Steelhead")


def test_the_committed_timings_read_whole_and_credit_both_sources():
    from pipeline.common.curated import SOURCE
    t = read_timing(SOURCE.run_timing / "timing.json")      # T331: source data, out of curated
    assert {r.source for r in t.psf} == {"psf"} and {r.source for r in t.dfo} == {"dfo"}
    assert len(t.psf) > 300 and len(t.dfo) > 4000
    assert {r.species for r in t.dfo} == {"Chinook", "Chum", "Coho", "Pink", "Sockeye"}     # no DFO steelhead
    assert {r.slot for r in t.psf if r.species == "Steelhead"} == {"Steelhead"}
    assert all(r.wsc for r in t.dfo) and all(r.cuid for r in t.psf)
    assert (t.sources["psf"]["credit"], t.sources["dfo"]["credit"]) == \
        ("Pacific Salmon Foundation (Salmon Watersheds Program)", "Fisheries and Oceans Canada") == \
        (CREDIT["psf"], CREDIT["dfo"])
    assert t.sources["dfo"]["licence"] == "Open Government Licence – Canada"
    # the Skeena's two steelhead runs are two records, named by their CU
    sk = sorted((r.name, r.label) for r in t.psf if r.species == "Steelhead" and r.name.startswith("Skeena"))
    assert ("Skeena Coastal Summers", "summer") in sk and ("Skeena Coastal Winters", "winter") in sk


def test_a_missing_timing_file_raises(tmp_path):
    with pytest.raises(FileNotFoundError, match="pipeline.runtiming.parse"):
        read_timing(tmp_path / "timing.json")


def test_dfo_counts_come_from_every_row_capped_to_the_latest_years():
    rows = [nuseds("1", "Coho", y) for y in (2001, 2002, 2003)]                # three dated years: a record
    for r, n in zip(rows, ("120", "0", "")):                                    # 0 is a count; empty is none
        r["NATURAL_SPAWNERS_TOTAL"] = n
    for y in range(2004, 2020):                                                 # undated years still count
        rows.append({**nuseds("1", "Coho", y), "STREAM_ARRIVAL_DT_FROM": "", "END_SPAWN_DT_TO": "",
                     "NATURAL_SPAWNERS_TOTAL": "n/a" if y == 2010 else str(y - 2000)})
    rows.append({**nuseds("1", "Chum", 2005), "NATURAL_SPAWNERS_TOTAL": "999"})   # another species: not this record
    out, rep = P.dfo_records(rows, {"1": (-121.7, 49.1, "Stream")})
    (rec,) = out
    assert rec["years"] == 3
    want = [[y, y - 2000] for y in range(2004, 2020) if y != 2010][-P.COUNT_YEARS:]
    assert rec["counts"] == want and len(want) == 12 and want[0] == [2007, 7]
    # fewer counted years: all of them, 0 kept, empty dropped
    out, _ = P.dfo_records(rows[:3], {"1": (-121.7, 49.1, "Stream")})
    assert out[0]["counts"] == [[2001, 120], [2002, 0]]
    assert rep["records_with_counts"] == 1


def test_adult_spawners_are_a_second_series_never_merged():
    rows = [nuseds("1", "Coho", y) for y in (2001, 2002, 2003)]
    for r, (t, a) in zip(rows, (("120", "100"), ("", "7"), ("5", ""))):
        r["NATURAL_SPAWNERS_TOTAL"], r["NATURAL_ADULT_SPAWNERS"] = t, a
    out, rep = P.dfo_records(rows, {"1": (-121.7, 49.1, "Stream")})
    (rec,) = out
    assert rec["counts"] == [[2001, 120], [2003, 5]]
    assert rec["adults"] == [[2001, 100], [2002, 7]]
    assert [rep[k] for k in ("records_with_counts", "records_with_adults", "records_with_both")] == [1, 1, 1]
    assert P.spawners({"NATURAL_ADULT_SPAWNERS": "9"}, P.ADULT_FIELD) == 9 and P.spawners({"NATURAL_ADULT_SPAWNERS": "9"}) is None


def test_spawners_reads_numbers_only():
    assert [P.spawners({"NATURAL_SPAWNERS_TOTAL": v}) for v in ("0", "12.0", " 7 ", "", "x", "-1", "nan")] == \
        [0, 12, 7, None, None, None, None]
    assert P.spawners({}) is None


def test_counts_round_trip_and_never_ride_a_psf_run(tmp_path):
    from pipeline.runtiming.timing import write_timing
    curve = [0] * 73
    curve[40] = 100
    dfo = {"key": "dfo:1:Coho:-", "source": "dfo", "species": "Coho", "slot": "Coho", "name": "n", "label": None,
           "curve": curve, "peak": None, "window": None, "counts": [[2001, 5], [2002, 0]], "adults": [[2001, 4]]}
    write_timing(tmp_path / "t.json", [], [dfo], {})
    assert read_timing(tmp_path / "t.json").dfo[0].counts == ((2001, 5), (2002, 0))
    assert read_timing(tmp_path / "t.json").dfo[0].adults == ((2001, 4),)
    psf = {**dfo, "key": "psf:1", "source": "psf"}
    with pytest.raises(ValueError, match="only DFO"):
        write_timing(tmp_path / "u.json", [psf], [], {})


def test_t552_a_renamed_upstream_column_is_refused_not_parsed_to_nothing(tmp_path):
    """(T552 item 1) DictReader + row.get would read every row of a renamed column as empty and skip it: an empty feed
    with no error. The header is checked first."""
    P.require_columns(P.NUSEDS_COLUMNS, P.NUSEDS_COLUMNS, "nuseds.csv")          # all there: no error
    renamed = [("SPECIES_NAME" if c == "SPECIES" else c) for c in P.NUSEDS_COLUMNS]
    with pytest.raises(SystemExit, match="lacks the column.*SPECIES"):
        P.require_columns(renamed, P.NUSEDS_COLUMNS, "nuseds.csv")
    with pytest.raises(SystemExit, match="lacks the column"):
        P.require_columns(None, P.NUSEDS_COLUMNS, "nuseds.csv")                 # an empty file has no header
    sites = tmp_path / "census_sites.csv"
    sites.write_text("GFE_ID,LONGITUDE,Y_LAT,GFE_TYPE\n1,-122.0,49.0,Stream\n", encoding="latin-1")
    with pytest.raises(SystemExit, match="X_LONGT"):
        P.read_sites(sites)
    sites.write_text("GFE_ID,X_LONGT,Y_LAT,GFE_TYPE\n1,-122.0,49.0,Stream\n", encoding="latin-1")
    assert P.read_sites(sites) == {"1": (-122.0, 49.0, "Stream")}


def test_t552_a_run_started_for_a_new_nuseds_fails_on_the_old_one():
    """(T552 item 2) the worker's run names the NuSEDS it was started for; sources older than it (the kept copy, not a
    refresh) refuse the run instead of rebuilding the old file and publishing nothing, green."""
    P.expect_dfo("20260601", "")                    # no expectation (a release or button run)
    P.expect_dfo("20270101", "20270101")
    P.expect_dfo("20270301", "20270101")            # newer still is fine
    with pytest.raises(SystemExit, match="started for 20270101.*refresh: true"):
        P.expect_dfo("20260601", "20270101")
    with pytest.raises(SystemExit, match="undated"):
        P.expect_dfo(None, "20270101")
