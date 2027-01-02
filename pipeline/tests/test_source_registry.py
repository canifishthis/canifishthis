"""(T1333 step 3a) THE ONE SOURCE REGISTRY (`pipeline.common.sources`) holds together: every source file's sidecar is the
one shape and carries its dataset's licence; every dataset names a real credit row, licence, publisher and NOTICE
section; every credit row is some dataset's; every live feed the worker or the app reads is a dataset; and what is
derived from the registry (the fetcher's records, the manifest's keys, NOTICE) cannot drift from it.

Each guard is a function over the tables, so the guards are mutation-tested here too: a broken credit, licence,
publisher, section or sidecar must each be reported.
"""
from __future__ import annotations

import dataclasses
import json
import re
from pathlib import Path

import pytest

from data import fetch_data as F
from pipeline.common import source_dates, sources as R
from pipeline.common.curated import REPO_ROOT, SOURCE

#: the sidecar's keys: nothing else (the one shape, `source_dates`)
SHAPE = {"_about", "_licence", "layers", "upstream"}


# ---- the guards ------------------------------------------------------------------------------------------------------

def dataset_problems(datasets=R.DATASETS, credits=R.CREDITS, licences=R.LICENCES, publishers=R.PUBLISHERS,
                     sections=R.NOTICE_SECTION) -> list:
    out = []
    for d in datasets.values():
        if d.kind not in (R.FILE, R.LIVE, R.BUILD):
            out.append(f"{d.key}: kind {d.kind!r}")
        if d.licence not in licences:
            out.append(f"{d.key}: licence {d.licence!r} is not a LICENCES id")
        if d.publisher not in publishers:
            out.append(f"{d.key}: publisher {d.publisher!r} is not a PUBLISHERS id")
        if not d.credits or set(d.credits) - set(credits):
            out.append(f"{d.key}: credits {d.credits} are not CREDITS rows")
        if len(d.shows) != len(d.credits) or not all(p and p.strip() for p in d.shows):
            out.append(f"{d.key}: says what it shows in the app, one phrase per credit row ({d.shows!r})")
        if d.notice not in sections:
            out.append(f"{d.key}: notice {d.notice!r} is not a NOTICE section")
        elif d.licence not in sections[d.notice].licences:
            out.append(f"{d.key}: its licence {d.licence} is not its NOTICE section {d.notice!r}'s "
                       f"({sections[d.notice].licences})")
        for c in set(d.credits) & set(credits):
            if d.licence not in credits[c].licences:
                out.append(f"{d.key}: its licence {d.licence} is not its credit row {c!r}'s ({credits[c].licences})")
        if d.kind == R.FILE and not (d.page and d.covers):
            out.append(f"{d.key}: a file names its page and what its record covers")
        if d.kind != R.FILE and not d.where.startswith("https://"):
            out.append(f"{d.key}: a {d.kind} is a URL, with no file path")
    return out


def credit_problems(datasets=R.DATASETS, credits=R.CREDITS, licences=R.LICENCES, publishers=R.PUBLISHERS) -> list:
    """A credit row is fed by a dataset shown in the app (its words are composed from them, `compose_shows`)."""
    out = [f"credit row {k!r} is no dataset's" for k in credits if not R.contributions(k, datasets)]
    for c in credits.values():
        if c.licence not in licences:
            out.append(f"credit {c.k}: licence {c.licence!r}")
        out += [f"credit {c.k}: publisher {p!r}" for p, _ in c.publisher if p not in publishers]
        # a further licence of a row is a real one, not the row's own, and says the words that licence asks for
        for lic, words in c.also:
            if lic not in licences:
                out.append(f"credit {c.k}: also-licence {lic!r}")
            elif lic == c.licence:
                out.append(f"credit {c.k}: also-licence {lic!r} is the row's own")
            elif words != licences[lic].attribution:
                out.append(f"credit {c.k}: also-licence {lic!r} words {words!r} are not the licence's")
    return out


def layout_problems(datasets=R.DATASETS) -> list:
    """(addendum 6) A folder of the layout is one publisher and one licence: every file dataset whose target is in it
    says the same."""
    out, by_folder = [], {}
    for d in datasets.values():
        if d.kind == R.FILE:
            folder = d.where.split("/")[0] if "/" in d.where.rstrip("/") else None
            if folder is None:
                out.append(f"{d.key}: its layout path {d.where!r} is in no publisher/licence folder")
                continue
            by_folder.setdefault(folder, set()).add((d.publisher, d.licence))
    out += [f"folder {f}/ mixes {sorted(s)}" for f, s in by_folder.items() if len(s) != 1]
    return out


def sidecar_problems(datasets=R.DATASETS, root: Path = SOURCE._dir()) -> list:
    """Every source FILE's `<stem>.source.json`: present, the one shape, dated, and its `_licence` its dataset's."""
    out = []
    for d in datasets.values():
        if d.kind != R.FILE:
            continue
        f = root / d.path
        side = source_dates.sidecar(f)
        if not side.is_file():
            out.append(f"{d.key}: no {side.name}")
            continue
        doc = json.loads(side.read_text(encoding="utf-8"))
        if set(doc) - SHAPE or not {"_about", "_licence", "layers"} <= set(doc):
            out.append(f"{d.key}: {side.name} is not the one shape ({sorted(doc)})")
            continue
        try:
            layers = source_dates.read(f)
        except SystemExit as e:
            out.append(f"{d.key}: {e}")
            continue
        if not layers:
            out.append(f"{d.key}: {side.name} dates nothing")
        if doc["_licence"] != R.record(d.key):
            out.append(f"{d.key}: {side.name}'s _licence is not its dataset's")
    return out


def notice_problems(sections=R.NOTICE_SECTIONS, licences=R.LICENCES) -> list:
    """Each NOTICE section names its licences, and prints the url of each that has one."""
    out = []
    for sec in sections:
        if sec.id not in ("code", "fonts") and not sec.licences:
            out.append(f"section {sec.id}: names no licence")
        for lic in sec.licences:
            if lic not in licences:
                out.append(f"section {sec.id}: licence {lic!r} is not a LICENCES id")
            elif licences[lic].url and licences[lic].url not in sec.body:
                out.append(f"section {sec.id}: does not print {lic}'s url")
    return out


# ---- the registry as it is -------------------------------------------------------------------------------------------

def test_every_dataset_names_real_rows():
    assert dataset_problems() == []


def test_every_credit_row_is_some_datasets_and_names_real_rows():
    assert credit_problems() == []


def test_every_notice_section_names_and_prints_its_licences():
    assert notice_problems() == []


#: THE CREDITS PAGE'S ORDER: today's LICENCE_ROWS (licences.ts), plus the Terrain Tiles row (owner 2026-11-30), and (T1428) the map switch's painted fish, and (T1942) B.C.'s list, and (T1796) the river place names. The pin
#: until step 3b emits the TypeScript from the registry
ROW_ORDER = ("synopsis", "bclaw", "inseason", "dfo", "fwa", "gnis", "osm", "osmland", "protomaps", "abbotsford", "burnaby",
             "portmoody", "squamish", "chilliwack", "terrain", "access", "wildlife_areas", "obstacles", "fishobs", "lakesurveys", "recsites", "bcparks",
             "fwaobstructions", "habitataccess", "thermalscapes", "cabd", "stocking", "depth", "river_places", "hatches", "hydat", "forecast",
             "own_models", "runs", "weather", "imagery", "imagery_mapbox", "icons", "access_icons", "switch_fish")


def test_the_credit_rows_keep_the_pages_order():
    assert tuple(R.CREDITS) == ROW_ORDER


@pytest.mark.needs_source
def test_every_source_file_is_where_its_dataset_says():
    """(data) Each file dataset's file (or folder) is on this machine at its path today."""
    missing = [f"{d.key}: {d.path}" for d in R.DATASETS.values()
               if d.kind == R.FILE and not (SOURCE / d.path).exists()]
    assert missing == []


def _committed_day(path: Path) -> str:
    import datetime
    import subprocess
    out = subprocess.run(["git", "log", "-1", "--format=%cs", "--", str(path)], cwd=REPO_ROOT, capture_output=True,
                         text=True, check=True).stdout.strip()
    return out or datetime.date.today().isoformat()


def test_no_sidecar_dates_a_file_later_than_it_was_recorded():
    """A cheap guard on a made-up day: a source's day is never later than the day its record was committed (a day
    earlier than the truth is not caught: the basis says where each came from)."""
    late = []
    for d in R.DATASETS.values():
        if d.kind != R.FILE:
            continue
        f = SOURCE / d.path
        layers = source_dates.read(f) or {}
        day = _committed_day(source_dates.sidecar(f))
        late += [f"{d.key}/{n}: {r['date']} > {day}" for n, r in layers.items() if r["date"] > day]
        late += [f"{d.key}/{n}: basis {r['basis']!r}" for n, r in layers.items() if len(r["basis"].strip()) < 10]
    assert late == []


def test_every_layout_folder_is_one_publisher_and_one_licence():
    assert layout_problems() == []


def test_every_source_file_has_its_sidecar_in_the_one_shape_with_its_licence():
    assert sidecar_problems() == []


def test_an_odbl_file_carries_its_record_inside_and_beside_it_the_same():
    """(T235) An OSM file in git carries `_licence` IN the file; the sidecar holds the same record."""
    for key in ("osm_places", "osm_streams"):
        f = SOURCE / R.DATASETS[key].path
        assert json.loads(f.read_text(encoding="utf-8"))["_licence"] == source_dates.read_licence(f) \
            == R.record(key), key


def test_every_fetch_entry_is_its_datasets_file_with_its_record():
    for key, cfg in F.datasets().items():
        d = R.DATASETS[cfg["dataset"]]
        assert d.kind == R.FILE and SOURCE / d.path == Path(cfg["dest"]), key
        assert cfg["licence"] == R.record(d.key), key


def test_the_releases_dated_sources_are_the_registrys():
    from pipeline.deliver.release.manifest import SOURCE_KEYS
    assert SOURCE_KEYS == R.RELEASE_KEYS == ("synopsis", "dfo", "fwa", "basemap", "hydat")


def test_the_forecast_words_are_typed_once_in_python():
    assert R.CREDITS["forecast"].wording == R.FORECAST_WORDS


def test_notice_and_the_odbl_page_are_generated():
    from pipeline.tools.emit import notice
    assert notice.main(["--check"]) == 0
    # every section a dataset names is printed, in the registry's order
    text = notice.render_notice()
    heads = [line for line in text.split("\n") if re.match(r"^\d+\. ", line)]
    assert [h.split(". ", 1)[1] for h in heads] == [s.title for s in R.NOTICE_SECTIONS]


def test_the_odbl_page_lists_every_osm_dataset():
    """Every OSM-derived source file is on the ODbL page (a committed file by its path, a fetched layer by its name)."""
    from pipeline.tools.emit import notice
    page = notice.render_odbl()
    for d in R.DATASETS.values():
        if d.licence == "ODbL-1.0" and d.kind == R.FILE and d.publisher == "osm":
            name = Path(d.path).stem if d.path.endswith(".gpkg") else d.path
            assert f"`{name}`" in page or f"`data/source/{d.path}`" in page or f"`{Path(d.path).name}`" in page, d.key
    assert len(page.splitlines()) <= 53                      # no longer than it was (the docs budget)


def test_the_osm_credit_rows_files_are_on_the_odbl_page():
    listed = {f.name for f in R.ODBL_COMMITTED} | {R.ODBL_NOTICE, R.FETCH_DATA}
    for c in R.CREDITS.values():
        assert {p for p, _ in R.compose_files(c.k)} <= listed, c.k
    assert [p for p, _ in R.compose_files("osmland")] == [R.ODBL_NOTICE, R.FETCH_DATA]
    assert R.compose_files("fwa") == ()


def test_a_credit_rows_words_are_composed_from_its_datasets():
    """(owner 2026-11-30) The page is made from the sources: a row with one dataset says that dataset's phrase, a
    row of several gives each phrase its own short sentence in registry order, then its note."""
    assert R.compose_shows("synopsis") == "The rules the app shows, and a copy of the printed book."
    assert R.compose_shows("obstacles") == "Falls. Dams. Culverts (the Fish obstacles layer)."
    assert R.compose_shows("hydat") == ("Gauge readings. Flow history. The Conditions map. Water temperature at some "
                                        "gauges.")
    assert R.compose_shows("forecast") == ("Forecast flows on the Conditions view. When each forecast was made. River "
                                           "forecasts are updated on weekdays.")
    # a phrase that holds a comma stays one sentence: no "; and" chain (owner 2026-11-30)
    assert R.compose_shows("dfo") == ("Salmon limits and closures, and the Salmon map colours. Where fresh water ends "
                                      "and tidal water begins.")
    rows = R.credit_rows()
    assert [r["k"] for r in rows] == list(R.CREDITS) and all(r["shows"] for r in rows)


# ---- every live feed the worker or the app reads is a dataset ---------------------------------------------------------

#: (T1333 audit) each live read, the file that makes it, and its dataset: a feed added without a dataset fails the scan
LIVE_READS = {
    "dfo_salmon_pages": "app/workers/feeds/src/dfo/fetch.ts",
    "inseason_notices": "app/workers/feeds/src/inseason.ts",
    "hydrometric_realtime": "app/workers/feeds/src/gauges/publish.ts",
    "wateroffice_realtime": "app/workers/feeds/src/gauges/publish.ts",
    "hydat_listing": "app/workers/feeds/src/gauges/publish.ts",
    "rfc_forecasts": "app/workers/feeds/src/gauges/forecast.ts",
    "rfc_forecast_layers": "app/workers/feeds/src/gauges/forecast.ts",
    "stocking": "app/workers/feeds/src/stocking.ts",
    "eccc_weather": "pipeline/gauges/riffle/sources.py",
    "eccc_weather_1km": "pipeline/gauges/riffle/west.py",
    "eccc_rain": "pipeline/gauges/riffle/sources.py",
    "noaa_gfs": "pipeline/gauges/riffle/sources.py",
    "nuseds": "app/workers/feeds/src/runtiming.ts",
    "open_meteo": "app/packages/data/src/spots/weather.ts",
    "open_meteo_archive": "app/packages/data/src/spots/weather.ts",
    "esri_imagery": "app/packages/map/src/endpoints.ts",
    "mapbox_satellite": "app/packages/core/src/imagery-providers.ts",   # (T1411) a Mapbox phone build's satellite
}
#: hosts the worker calls that carry no third-party data (its own site, GitHub, Apple push, an error-doc link, and the
#: Province's copyright page, which the forecast credit links)
NOT_DATA = {"canifishthis.ca", "api.github.com", "api.push.apple.com", "api.sandbox.push.apple.com",
            "errors.pydantic.dev",
            "notices.dfo-mpo.gc.ca",     # (T1645) a link in the owner's reminder; the worker reads no notice yet
            "noaa-gfs-bdp-pds.s3.amazonaws.com"}   # (T2181) a HEAD only: is the newest U.S. weather run out? RIFFLE's job on GitHub reads the run itself


def _host(url: str) -> str:
    return url.split("/")[2]


def test_the_live_datasets_are_the_pinned_list():
    assert {k for k, d in R.DATASETS.items() if d.kind == R.LIVE} == set(LIVE_READS)


def test_each_live_dataset_is_read_where_the_list_says():
    for key, rel in LIVE_READS.items():
        where = R.DATASETS[key].where
        src = (REPO_ROOT / rel).read_text(encoding="utf-8")
        assert where.rstrip("/").split("?")[0] in src or where.rstrip("/").split("?")[0].rsplit("/", 1)[0] in src, key


def test_every_host_the_feeds_worker_calls_is_a_dataset():
    live = {_host(d.where) for d in R.DATASETS.values() if d.kind == R.LIVE}
    found = set()
    for f in (REPO_ROOT / "app/workers/feeds/src").rglob("*.ts"):
        if f.name.endswith(".test.ts"):
            continue
        found |= set(re.findall(r"https://([a-zA-Z0-9.-]+)", f.read_text(encoding="utf-8")))
    assert found - live - NOT_DATA == set()


def test_every_host_our_own_models_read_is_a_dataset():
    """(T2190) The forecast and clarity jobs fetch for the app too, outside the worker."""
    live = {_host(d.where) for d in R.DATASETS.values() if d.kind == R.LIVE}
    files = [f for d in ("riffle", "silt", "dams") for f in (REPO_ROOT / "pipeline/gauges" / d).rglob("*.py")]
    found = {h for f in files for h in re.findall(r"https://([a-zA-Z0-9.-]+)", f.read_text(encoding="utf-8"))}
    assert "dd.weather.gc.ca" in found
    # what they learned from is in no code of this repo, so the list itself is pinned (RIFFLE's and SILT's bundles)
    assert {k for k, d in R.DATASETS.items() if d.credits == ("own_models",) and d.kind == R.BUILD} == {
        "ecmwf_hres", "noaa_gefs", "enmods", "bioterrain", "soil_survey", "bedrock", "fire_perimeters", "fire_perimeters_now", "surficial_geology", "soilgrids",
        "caravan_qual", "sentinel2", "copernicus_dem", "daymet", "nasa_power", "usgs_water"}
    assert found - live - {"data-staging.canifishthis.ca"} == set()          # the app's own data


# ---- the guards catch what they guard (mutations) --------------------------------------------------------------------

def _with(table: dict, key: str, **change) -> dict:
    return {**table, key: dataclasses.replace(table[key], **change)}


@pytest.mark.parametrize("change, says", [
    ({"credits": ("nope",)}, "are not CREDITS rows"),
    ({"licence": "CC-BY"}, "is not a LICENCES id"),
    ({"publisher": "someone"}, "is not a PUBLISHERS id"),
    ({"notice": "item 99"}, "is not a NOTICE section"),
    ({"kind": "live"}, "a live is a URL, with no file path"),
])
def test_a_broken_dataset_is_reported(change, says):
    assert any(says in p for p in dataset_problems(_with(R.DATASETS, "dams", **change)))


@pytest.mark.parametrize("key, licence, says", [
    ("rfc_forecasts", "OGL-BC", "is not its credit row 'forecast'"),
    ("stocking", "CC0-1.0", "is not its credit row 'stocking'"),
    ("dfo_salmon_pages", "OGL-Canada-2.0", "is not its NOTICE section 'dfo_terms'"),
    ("bathymetry_sheet_footprints", "ODbL-1.0", "is not its credit row 'depth'"),
])
def test_a_dataset_under_another_licences_row_or_section_is_reported(key, licence, says):
    assert any(says in p for p in dataset_problems(_with(R.DATASETS, key, licence=licence)))


@pytest.mark.parametrize("also, says", [
    ((("Nope-1.0", "x"),), "also-licence 'Nope-1.0'"),
    ((("Canada-Terms", None),), "also-licence 'Canada-Terms' is the row's own"),
    ((("OGL-Canada-2.0", None),), "also-licence 'OGL-Canada-2.0' words None are not the licence's"),
    ((("OGL-Canada-2.0", "Contains information."),), "are not the licence's"),
])
def test_a_rows_further_licence_must_be_real_and_say_its_words(also, says):
    problems = credit_problems(credits=_with(R.CREDITS, "dfo", also=also))
    assert any(says in p for p in problems), problems


def test_a_rows_further_licences_reach_the_credit_rows():
    dfo = next(r for r in R.credit_rows() if r["k"] == "dfo")
    assert dfo["also"] == [{"licence": "OGL-Canada-2.0", "wording": R.LICENCES["OGL-Canada-2.0"].attribution,
                            "url": R.LICENCES["OGL-Canada-2.0"].url}]


def test_a_section_that_drops_its_licences_url_is_reported():
    canada = [dataclasses.replace(s, body=s.body.replace("open.canada.ca", "x")) if s.id == "canada" else s
              for s in R.NOTICE_SECTIONS]
    assert "section canada: does not print OGL-Canada-2.0's url" in notice_problems(canada)


def test_an_unknown_licence_record_is_refused_by_name():
    with pytest.raises(ValueError, match="names no registry licence"):
        R.licence_of_record({"name": "Some Licence"})


def test_a_dataset_that_says_nothing_it_shows_is_reported():
    assert any("one phrase per credit row" in p for p in dataset_problems(_with(R.DATASETS, "dams", shows=())))
    assert any("one phrase per credit row" in p for p in dataset_problems(_with(R.DATASETS, "fwa",
                                                                                  shows=("streams",))))


def test_dropping_a_datasets_phrase_changes_its_row():
    assert R.compose_shows("obstacles") == "Falls. Dams. Culverts (the Fish obstacles layer)."
    assert R.compose_shows("obstacles", _with(R.DATASETS, "dams", in_app=False)) == ("Falls. Culverts (the Fish "
                                                                                      "obstacles layer).")
    gone = {k: d for k, d in R.DATASETS.items() if k != "access_points"}
    assert R.compose_shows("osm", gone) == (
        "Roads, towns and land on the basemap. Town names in search. Two side channels (Northrop Channel, Ruskin "
        "Channel). Thirteen lake and pond outlines. Some local water names. Some bridges, dams and falls where a rule starts or ends. A short stretch of Weaver Creek. Some river place names. Offered "
        "under the ODbL in the app's public repository.")


def test_a_row_no_dataset_feeds_cannot_be_composed():
    with pytest.raises(ValueError, match="no dataset puts anything in the app under it"):
        R.compose_shows("icons", {k: d for k, d in R.DATASETS.items() if "icons" not in d.credits})


def test_an_unused_credit_row_is_reported():
    ds = {k: d for k, d in R.DATASETS.items() if "icons" not in d.credits}
    assert credit_problems(ds) == ["credit row 'icons' is no dataset's"]


def test_a_folder_of_two_licences_is_reported():
    assert layout_problems(_with(R.DATASETS, "dams", licence="CC0-1.0")) == [
        "folder bc/ mixes [('province', 'CC0-1.0'), ('province', 'OGL-BC')]"]


def _tree(tmp_path: Path, key: str) -> Path:
    """A copy of one dataset's committed sidecar in a scratch source root."""
    d = R.DATASETS[key]
    side = source_dates.sidecar(tmp_path / d.path)
    side.parent.mkdir(parents=True, exist_ok=True)
    side.write_text(source_dates.sidecar(SOURCE / d.path).read_text(encoding="utf-8"), encoding="utf-8")
    return side


def test_a_broken_sidecar_is_reported(tmp_path):
    one = {"dams": R.DATASETS["dams"]}
    side = _tree(tmp_path, "dams")
    assert sidecar_problems(one, tmp_path) == []
    good = json.loads(side.read_text())
    side.write_text(json.dumps({**good, "_licence": {**good["_licence"], "url": "https://elsewhere"}}))
    assert sidecar_problems(one, tmp_path) == ["dams: dams.source.json's _licence is not its dataset's"]
    side.write_text(json.dumps({**good, "pages": 3}))
    assert "is not the one shape" in sidecar_problems(one, tmp_path)[0]
    side.write_text(json.dumps({**good, "layers": {"dams": {"date": "someday", "basis": "x"}}}))
    assert "is not {date" in sidecar_problems(one, tmp_path)[0]
    side.unlink()
    assert sidecar_problems(one, tmp_path) == ["dams: no dams.source.json"]


def test_the_odbl_page_names_each_osm_water_facts_table_from_the_schema(monkeypatch):
    """(T1333) The access points' row is read from the water-facts schema: an ODbL table by name, and a table of mixed
    rows (`licence_by_source`, T1332's `access_points`) by the rows whose source is OSM."""
    from types import SimpleNamespace as T

    from pipeline.atlas.water_facts import schema as S
    from pipeline.tools.emit import notice
    assert notice.water_facts_shipped("access_points") == (
        "release file `water-facts`, its tables `access_osm`, `falls_osm` and `access_points` (its rows whose `source` "
        "is `osm`) only (the rest of the file is CC-BY-NC-SA-4.0 / CC0-1.0 / OGL-BC)")
    mixed = T(name="access_points", file="water-facts", licence="OGL-BC", sources=("osm_access", "rec_sites"),
              licence_by_source=(("rec", "OGL-BC"), ("osm", "ODbL-1.0")))
    monkeypatch.setattr(S, "TABLES", (mixed, *[t for t in S.TABLES if t.name == "falls_osm"]))
    assert notice.water_facts_shipped("access_points") == (
        "release file `water-facts`, its tables `access_points` (its rows whose `source` is `osm`) and `falls_osm` "
        "only (the rest of the file is CC-BY-NC-SA-4.0 / CC0-1.0 / OGL-BC)")
