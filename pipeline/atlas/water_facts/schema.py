"""(T1332) THE WATER FACTS CONTRACT: every table, column, unit and quantisation the Info tab's facts ship in, the fetched
source each comes from, and the three release files they are packed into. Written FIRST, by the lead; the fetchers, the
two builders and the format/app lane build against it and never change it alone (a change is the lead's, here, once).

The spec this restates (ranks, coverage, one source per fact, the overlaps resolved): T1332 SPEC.md, `size/report.md`
(the research folder, git-ignored). A fact the data does not hold is ABSENT (None), never a guess (AGENTS 32).

THE DATA FLOW (IMPLEMENT.md "the clean way", the obstacles layer's pattern):

    data/fetch_data.py  ->  SOURCE/<topic>/...          RAW, one file per source with its *.source.json (`SOURCES`)
    facts stage         ->  GENERATED.water_facts/      LINKED: the raw files + the atlas registry -> one sidecar,
                            water_facts.sqlite           keyed by item_id (durable, AGENTS 5), values QUANTISED here
    deliver water_facts ->  bundle dir / water-facts.bin PACKED: item_id -> core's `item.ord`, ONE file
    release             ->  water-facts                  registered in `release/contract.FILES` (OPTIONAL)
    app                 ->  core/src/waterFacts.ts       decoded, `WaterSource.waterFacts()`, a `@app/ui` hook; no UI

The sidecar never holds an `ord`: ords are assigned by the bundle (`deliver/bundle/build.py`, the only place) and are
per release. The link is made in the build (never at fetch time) because item ids come from the atlas registry.

Owner defaults taken while their calls are open (T1332 ## Owner): thermalscapes 2001-2020; the rank-5 list dropped
(gradient, magnitude, culvert counts, lake pH / TDS / O2 / temperature / colour / H2S, fee / trailer / motor tags);
rank-4 fields kept (drainage, elevations, rapids, shoreline). Salmon CO / CM / SK / PK are in "fish seen here" (owner
2026-11-30). Points for an Info map are NOT here (the T1119 basemap layer carries them).
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Optional, Tuple

from pipeline.common.curated import SOURCE, SOURCE_LAYERS

from pipeline.deliver.salmon import SPECIES as SALMON_SPECIES
from pipeline.regs.parsing.catalogue_parts.species import BOOK_SPECIES

#: the sidecar's format (its `meta.format`); a change of any table below is a new number
SIDECAR_FORMAT = "water-facts-sidecar/1"
#: the sidecar's file name under `GENERATED.water_facts`
SIDECAR_NAME = "water_facts.sqlite"
#: the stage's coverage report beside it (every table's rows and items, every count a builder reports)
REPORT_NAME = "report.json"

# ---------------------------------------------------------------------------------------------------------------------
# Licences and the three release files
# ---------------------------------------------------------------------------------------------------------------------

OGL = "OGL-BC"                 # Open Government Licence – British Columbia
CC0 = "CC0-1.0"                # thermalscapes (Weller et al. 2023, Zenodo 8048298)
ODBL = "ODbL-1.0"              # OpenStreetMap: share-alike stays on its own file (T1119)
CABD = "CC-BY-NC-SA-4.0"       # Canadian Aquatic Barriers Database (owner 2026-11-30: used, non-commercial)

#: {release file name: (format, licences it may hold)}. ONE FILE (owner 2026-11-30: "it shoul djust be a single release
#: file"): a COLLECTION of separate tables, never merged rows. Each table keeps its own licence (`Table.licence`) and each
#: source its credit on the Credits page and in NOTICE, as every earlier source ("handle credits the same way we have
#: handled other credits in the past"): the OSM tables stay ODbL and the CABD fishways BY-NC-SA inside it.
RELEASE_FILES: dict[str, tuple[str, frozenset]] = {
    "water-facts": ("water-facts/1", frozenset({OGL, CC0, ODBL, CABD})),
}

# ---------------------------------------------------------------------------------------------------------------------
# Enumerations (an enum column stores the member's index; None = absent). Emitted to TypeScript (AGENTS 40).
# ---------------------------------------------------------------------------------------------------------------------

#: fish seen: the book's 22 (its order, `BOOK_SPECIES`; BT/ADV/ABT/BT-DV are DV, CCT/WCT/ACT are CT, SST/WST are ST,
#: AGENTS 45) then the five salmon (`deliver.salmon.SPECIES`, CH first). Any other FISS code is not shipped.
SPECIES: Tuple[str, ...] = (*BOOK_SPECIES, *SALMON_SPECIES)
assert len(SPECIES) == len(set(SPECIES)) == 27, SPECIES

#: the habitat accessibility model's answer for one fish on one stream (None: the model says nothing, e.g. out of range)
REACH = ("none", "whole", "lower")           # "lower": up to `*_km_dm` from the mouth
#: a stream's size, from FWA stream order at the mouth refined by drainage area (the builder owns the thresholds)
SIZE_WORDS = ("small creek", "creek", "large creek", "small river", "river", "large river")
#: a launch's surface, the best one listed on the water
LAUNCH_TYPE = ("cartop", "gravel", "concrete")
#: Rec Sites road access, the easiest listed
ROAD = ("2wd", "4wd", "trail_or_boat")
#: where a lake's max depth came from: a Lake Inventory Survey, else the depth chart's deepest line (15 lakes)
DEPTH_SOURCE = ("survey", "chart")

ENUMS: dict[str, Tuple[str, ...]] = {"species": SPECIES, "reach": REACH, "size_word": SIZE_WORDS,
                                     "launch_type": LAUNCH_TYPE, "road": ROAD, "depth_source": DEPTH_SOURCE}

# ---------------------------------------------------------------------------------------------------------------------
# Columns and tables
# ---------------------------------------------------------------------------------------------------------------------

#: column kinds. uint/int: an integer count of `step` units (int is zigzagged in the release file); bool: 0/1;
#: enum: index into ENUMS[enum]; str: text (one string table per release file); item: another water, an item_id in the
#: sidecar and its core `ord` in the release file
KINDS = ("uint", "int", "bool", "enum", "str", "item")


@dataclass(frozen=True)
class Column:
    name: str
    kind: str
    #: what one stored unit is ("0.1 m", "1 m", "year - 1900", "count", ...): the app multiplies, nothing else
    unit: str = ""
    enum: Optional[str] = None
    #: None never allowed (every row holds it)
    required: bool = False
    doc: str = ""

    def __post_init__(self):
        if self.kind not in KINDS:
            raise ValueError(f"column {self.name}: kind {self.kind!r} not in {KINDS}")
        if (self.kind == "enum") != (self.enum is not None):
            raise ValueError(f"column {self.name}: an enum column names its enum, no other does")
        if self.enum is not None and self.enum not in ENUMS:
            raise ValueError(f"column {self.name}: no enum {self.enum!r}")


@dataclass(frozen=True)
class Table:
    name: str
    file: str                  # a RELEASE_FILES key
    licence: str
    #: many rows per water (sorted within the water by `order`), else at most one
    many: bool
    columns: Tuple[Column, ...]
    #: SOURCES keys the table is made from
    sources: Tuple[str, ...]
    #: the builder module under pipeline/atlas/water_facts/ (the one writer of the table)
    builder: str
    #: the columns a water's rows are sorted by (after item); the sidecar's primary key is (item_id, *order)
    order: Tuple[str, ...] = ()
    #: which kind of water may carry a row ("stream", "lake" or both): a row on any other is refused
    kinds: Tuple[str, ...] = ("stream", "lake")
    doc: str = ""

    def __post_init__(self):
        lic = RELEASE_FILES[self.file][1]
        if self.licence not in lic:
            raise ValueError(f"table {self.name}: licence {self.licence} cannot go in {self.file} ({sorted(lic)})")
        names = [c.name for c in self.columns]
        if len(set(names)) != len(names) or "item_id" in names:
            raise ValueError(f"table {self.name}: duplicate or reserved column")
        if not set(self.order) <= set(names) or (self.many and not self.order):
            raise ValueError(f"table {self.name}: a many-row table orders its rows by its own columns")


C = Column
KM = "0.1 km from the stream's mouth along its main stem"

TABLES: Tuple[Table, ...] = (
    # ---- both kinds ---------------------------------------------------------------------------------------------
    Table("species", "water-facts", OGL, True, (
        C("sp", "enum", enum="species", required=True),
        C("last_year", "uint", "year - 1900", doc="newest dated observation; None: every record undated"),
        C("spawn", "bool", required=True, doc="a spawning stage seen (S, SPL, SPM, SPE)"),
    ), ("fiss_observations", "fwa_streams", "fwa_lakes", "fwa_wetlands", "fwa_manmade"), "species", order=("sp",),
        doc="Fish seen here (rank 1), last year seen (2), spawning seen (4). Known BC Fish Observations; stocking "
            "release records dropped; habitat-model observations not used (a subset)."),

    # ---- streams: barriers and reach (Build A) ------------------------------------------------------------------
    Table("reach", "water-facts", OGL, False, (
        C("salmon", "enum", enum="reach"),
        C("salmon_km", "uint", "0.1 km", doc="the modelled limit, only when salmon is lower"),
        C("salmon_dam_below", "bool", doc="a dam stands below the modelled limit (the model counts natural barriers)"),
        C("steelhead", "enum", enum="reach"),
        C("steelhead_km", "uint", "0.1 km"),
        C("steelhead_dam_below", "bool"),
    ), ("habitat_access",), "barriers", kinds=("stream",),
        doc="Salmon / steelhead can reach (rank 2), MODELLED (Province's habitat accessibility model). Not the "
            "Rules tab's steelhead stamp."),
    Table("falls", "water-facts", OGL, True, (
        C("km", "uint", KM, required=True), C("name", "str"), C("height_m", "uint", "1 m"),
    ), ("fish_obstacles_fiss", "fwa_obstructions"), "barriers", order=("km", "name"), kinds=("stream",),
        doc="Falls (rank 2), shown when named or >= 5 m; FISS position + height, FWA name. One falls from several "
            "sources: 100 m on one line, or the same name within 1 km. A falls leaning on OSM goes to falls_osm."),
    Table("dams", "water-facts", OGL, True, (
        C("km", "uint", KM, required=True), C("name", "str"), C("height_m", "uint", "1 m"),
    ), ("fish_obstacles_dams", "fish_obstacles_fiss", "fwa_obstructions"), "barriers", order=("km", "name"),
        kinds=("stream",),
        doc="Dams (rank 2): WRIS first; an unnamed FISS / FWA dam only with no WRIS dam within 600 m."),
    Table("rapids", "water-facts", OGL, True, (
        C("km", "uint", KM, required=True), C("name", "str", required=True),
    ), ("fwa_obstructions",), "barriers", order=("km", "name"), kinds=("stream",),
        doc="Named rapids (rank 4), FWA obstructions."),

    # ---- streams: physical (Build B) ----------------------------------------------------------------------------
    Table("stream", "water-facts", OGL, False, (
        C("size_word", "enum", enum="size_word"),
        C("order", "uint", "FWA stream order at the mouth"),
        C("length", "uint", "0.1 km", doc="main stem in B.C. (the blue line with the largest drainage)"),
        C("drainage", "uint", "2 significant figures: code = 90 * (e + 2) + (m - 10), area ~= m * 10**e / 10 km2",
          doc="FWA named watershed AREA_HA at the mouth (rank 4); None where the item starts part-way up its line"),
        C("mouth_elev", "int", "1 m", doc="FWA line Z at the mouth"),
        C("source_rise", "int", "1 m", doc="source elevation minus mouth_elev (negative on some sloughs)"),
        C("aug_temp_mouth", "uint", "0.1 degC", doc="MODELLED mean August water temperature 2001-2020 at the mouth"),
        C("aug_temp_warmest", "uint", "0.1 degC", doc="the warmest reach's, minus aug_temp_mouth (>= 0)"),
    ), ("fwa_streams", "fwa_watersheds", "thermalscapes"), "streams", kinds=("stream",),
        doc="Size word (rank 1), main-stem length (1), August temperature (2, labelled modelled), drainage area and "
            "elevations (4). Flows into, gauged since and named tributaries ship already (water_exit, gauge_stats)."),
    Table("stream_lakes", "water-facts", OGL, True, (
        C("km", "uint", KM, required=True), C("lake", "item", required=True),
    ), ("fwa_streams",), "streams", order=("km", "lake"), kinds=("stream",),
        doc="Lakes it runs through (rank 3): FWA WATERBODY_KEY on the main stem, mouth first."),

    # ---- lakes (Build B) ----------------------------------------------------------------------------------------
    Table("lake", "water-facts", OGL, False, (
        C("max_depth", "uint", "0.1 m"),
        C("max_depth_source", "enum", enum="depth_source", doc="set by the deliver step only: the sidecar holds the "
          "survey's (\"survey\"); deliver fills \"chart\" from lake-facts where no survey holds a depth"),
        C("max_depth_year", "uint", "year - 1900"),
        C("mean_depth", "uint", "0.1 m"), C("mean_depth_year", "uint", "year - 1900"),
        C("secchi", "uint", "0.1 m", doc="water clarity"), C("secchi_year", "uint", "year - 1900"),
        C("shoal_pct", "uint", "1 %", doc="littoral share"), C("shoal_year", "uint", "year - 1900"),
        C("elevation", "int", "1 m", doc="FWA: the Z of the lake's streams at its outlet (the polygons carry no Z)"),
        C("shoreline", "uint", "0.1 km", doc="FWA GEOMETRY_Length"),
        C("survey_report", "uint", "ACAT reportId (the app holds the URL prefix)"),
    ), ("lake_surveys", "fwa_lakes", "fwa_manmade", "fwa_streams"), "lakes", kinds=("lake",),
        doc="Max depth (rank 1), mean depth and elevation (2), Secchi (3), shoal %, shoreline, report link (4). "
            "Each survey value is the LATEST survey holding it, with that survey's year. Sentinels dropped: max "
            "> 520 m, mean >= 9999 or > max, Secchi >= 99.9 or > 40 m. Area ships already (item.area_ha)."),

    # ---- access (Build B): two tables by licence, combined only at display --------------------------------------
    Table("access", "water-facts", OGL, False, (
        C("launches", "uint", "count", doc="public boat launches (Rec Sites)"),
        C("launch_type", "enum", enum="launch_type"),
        C("road", "enum", enum="road"),
        C("camp_sites", "uint", "count", doc="Rec Sites NUM_CAMP_SITES at the water"),
        C("park_camping", "bool", doc="a BC Parks campground at the water"),
        C("dock", "bool", doc="a public dock (Rec Sites)"),
    ), ("rec_sites", "bc_parks", "bc_parks_polygons", "fwa_lakes", "fwa_manmade", "fwa_wetlands", "fwa_streams"),
        "access",
        doc="Public launch (rank 1 on lakes), road access and campground (2), dock (3). Public only (owner: \"make "
            "sure lakes only have public marina/dock etc.\"). A row with every value empty is not written."),
    Table("access_osm", "water-facts", ODBL, False, (
        C("launches", "uint", "count", doc="public OSM slipways no Rec Sites launch stands within 150 m of"),
        C("launch_type", "enum", enum="launch_type"),
        C("marina", "bool", doc="a public leisure=marina"),
        C("dock", "bool", doc="a pier / fishing platform with a public signal, not part of a launch or marina"),
    ), ("osm_access", "rec_sites", "bc_parks_polygons", "private_parcels", "fwa_lakes", "fwa_manmade", "fwa_wetlands",
        "fwa_streams"), "access",
        doc="OSM's share of access: launches Rec Sites lacks, public marinas (rank 4), public piers (3)."),
    Table("falls_osm", "water-facts", ODBL, True, (
        C("km", "uint", KM, required=True), C("name", "str"), C("height_m", "uint", "1 m"),
    ), ("osm_access", "fish_obstacles_fiss", "fwa_obstructions"), "barriers", order=("km", "name"), kinds=("stream",),
        doc="A shown falls whose position, name or height leans on OSM."),

    # ---- CABD (Build A) -----------------------------------------------------------------------------------------
    Table("fishways", "water-facts", CABD, True, (
        C("km", "uint", KM, required=True), C("name", "str"),
    ), ("cabd_fishways",), "barriers", order=("km", "name"), kinds=("stream",),
        doc="Fishways (rank 3), NOT A COMPLETE LIST (owner 2026-11-30): one listed is a fishway; none listed is no "
            "claim of none."),
)

TABLE = {t.name: t for t in TABLES}
assert len(TABLE) == len(TABLES)


def file_tables(file: str) -> Tuple[Table, ...]:
    """The tables of one release file, in contract order (a table's id in the file is its index here)."""
    if file not in RELEASE_FILES:
        raise KeyError(f"no water-facts release file {file!r}")
    return tuple(t for t in TABLES if t.file == file)


# ---------------------------------------------------------------------------------------------------------------------
# Fetched sources (data/fetch_data.py writes each; the facts stage reads each; a missing one RAISES naming the fetch)
# ---------------------------------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Source:
    """A fetched source file the contract names. `dest` says WHERE: `<SOURCE.field>` (T1333: a `curated.Source` field, and
    for a GeoPackage layer of the layout its layer from `curated.SOURCE_LAYERS`: no second table of paths here), or a
    path under the source root (the files T1333 step 2 has not moved). `layer` is only for a file outside the layout."""
    key: str
    dest: str
    #: layer inside dest (a gpkg outside `SOURCE_LAYERS`) or None
    layer: Optional[str]
    licence: str
    #: the credit line, for the Credits page and NOTICE, word for word
    credit: str
    #: the `data/fetch_data.py --layers` key (a `datasets()` entry) that fetches it. (T1333 step 0) the main-gpkg and
    #: fish_obstacles layers are now fetched into per-dataset files under data/source/{fwa,bc,parcelmap}/; this names that
    #: entry, and T1333 step 2 moves these readers onto those files (`SOURCE.require`). A key no entry has is refused by
    #: test_fetch_water_facts.py, so a missing-file message never names a fetch that does not exist
    fetch: str
    doc: str = ""


def _field(name: str) -> str:
    """`dest` of a source that is a `curated.Source` field."""
    return f"<SOURCE.{name}>"


_OGL_CREDIT = "Contains information licensed under the Open Government Licence – British Columbia"

SOURCES: Tuple[Source, ...] = (
    Source("fiss_observations", _field("fish_observations"), None, OGL,
           f"{_OGL_CREDIT}: Known BC Fish Observations and BC Fish Distributions", "fish_observations",
           "WHSE_FISH.FISS_FISH_OBSRVTN_PNT_SP, whole (~382k points)"),
    Source("lake_surveys", _field("lake_surveys"), None, OGL,
           f"{_OGL_CREDIT}: Lake Inventory Surveys (FISS)", "lake_surveys", "WHSE_FISH.FISS_LAKE_SURVEYS_SVW"),
    Source("rec_sites", _field("rec_sites"), None, OGL,
           f"{_OGL_CREDIT}: Recreation Sites and Trails BC", "rec_sites",
           "Rec Sites points, structures, access; NO operator or phone fields"),
    Source("bc_parks", _field("parks_api"), None, OGL,
           f"{_OGL_CREDIT}: BC Parks", "parks_api",
           "BC Parks API (protected areas, facilities, camping types), fetched at build time only, never live"),
    Source("osm_access", _field("access_points"), None, ODBL, "© OpenStreetMap contributors", "access_points",
           "Overpass snapshot: slipways, marinas, piers, fishing platforms, waterfalls (all tags + way/relation "
           "centres); replaces the stale gpkg `water_access_points` for these facts"),
    Source("fish_obstacles_fiss", "fish_obstacles/fish_obstacles.gpkg", "fiss", OGL,
           f"{_OGL_CREDIT}: FISS Obstacles", "fiss_obstacles", "already fetched for the obstacles layer (T173)"),
    Source("fish_obstacles_dams", "fish_obstacles/fish_obstacles.gpkg", "dams", OGL,
           f"{_OGL_CREDIT}: BC Dams (WRIS)", "dams", "already fetched for the obstacles layer (T173)"),
    Source("fwa_obstructions", _field("fwa_obstructions"), None, OGL,
           f"{_OGL_CREDIT}: Freshwater Atlas Obstructions", "fwa_obstructions",
           "WHSE_BASEMAPPING.FWA_OBSTRUCTIONS_SP (falls, rapids, dams; carries its own blue line + measure)"),
    Source("habitat_access", _field("habitat_access"), "model_access", OGL,
           f"{_OGL_CREDIT}: Freshwater fish habitat accessibility model (Province of B.C.)", "habitat_access",
           "the Province's copy (bchamp object store) of the salmon / steelhead accessibility model per segment, "
           "with its dam-downstream flags; the file `regs.steelhead.known_waters` already reads (6.7 GB)"),
    Source("thermalscapes", _field("thermalscapes"), None, CC0,
           "Stream thermalscapes: Weller, J.D. et al. (2023), CC0, Zenodo 10.5281/zenodo.8048298", "thermalscapes",
           "the Zenodo copy (Dryad refuses automated clients; md5 identical), read in place (/vsizip/)"),
    Source("cabd_fishways", _field("fishways"), None, CABD,
           "Canadian Aquatic Barriers Database, Canadian Wildlife Federation (CC BY-NC-SA 4.0)", "fishways",
           "CABD API, B.C. fishways"),
    # read from the FWA GeoPackage the atlas already reads (no fetch of their own)
    Source("fwa_streams", "<SOURCE.fwa_gpkg>", "streams", OGL, f"{_OGL_CREDIT}: Freshwater Atlas", "streams",
           "the atlas's own source: stream order, Z, waterbody key on the main stem"),
    Source("fwa_watersheds", "<SOURCE.fwa_gpkg>", "watersheds", OGL, f"{_OGL_CREDIT}: Freshwater Atlas", "named_watersheds",
           "FWA named watersheds AREA_HA"),
    Source("fwa_lakes", "<SOURCE.fwa_gpkg>", "lakes", OGL, f"{_OGL_CREDIT}: Freshwater Atlas", "lakes",
           "lake polygons (GEOMETRY_Length; they carry no Z: a lake's elevation is its streams' outlet Z)"),
    Source("fwa_manmade", "<SOURCE.fwa_gpkg>", "manmade", OGL, f"{_OGL_CREDIT}: Freshwater Atlas", "manmade_waterbodies",
           "manmade waterbodies (reservoirs: Williston, Koocanusa ...), the lakes' columns"),
    Source("fwa_wetlands", "<SOURCE.fwa_gpkg>", "wetlands", OGL, f"{_OGL_CREDIT}: Freshwater Atlas", "wetlands",
           "wetland polygons (access matching)"),
    Source("bc_parks_polygons", "<SOURCE.fwa_gpkg>", "parks_bc", OGL, f"{_OGL_CREDIT}: BC Parks", "provincial_parks",
           "park polygons in the main gpkg: the BC Parks camping tie and the in-a-park public signal"),
    Source("private_parcels", "<SOURCE.fwa_gpkg>", "land_parcels_private", OGL, f"{_OGL_CREDIT}: ParcelMap BC",
           "parcels_by_owner_type", "private parcels in the main gpkg: the access public rule (a private parcel within "
           "30 m / 2 m)"),
)
SOURCE_BY_KEY = {s.key: s for s in SOURCES}
assert len(SOURCE_BY_KEY) == len(SOURCES)
assert all(k in SOURCE_BY_KEY for t in TABLES for k in t.sources), "a table names an undeclared source"
#: the FWA gpkg sources: their path is `SOURCE.fwa_gpkg`, the stage keys them by the gpkg's stamp
FWA_GPKG = "<SOURCE.fwa_gpkg>"


def source_path(s: Source) -> Path:
    """The file a source is read from: a `curated.Source` field of the layout (T1333), else a path under the source root."""
    if s.dest.startswith("<SOURCE.") and s.dest.endswith(">"):
        return Path(getattr(SOURCE, s.dest[len("<SOURCE."):-1]))
    return Path(SOURCE / s.dest)


def source_layer(s: Source) -> Optional[str]:
    """The layer inside it: from `curated.SOURCE_LAYERS` when the file is a layer of the layout (the field is named for
    its layer), else the source's own `layer`."""
    field = s.dest[len("<SOURCE."):-1] if s.dest.startswith("<SOURCE.") else None
    if field in SOURCE_LAYERS and s.dest != FWA_GPKG:
        return SOURCE.layer(field)[1]
    return s.layer

# ---------------------------------------------------------------------------------------------------------------------
# The sidecar (water_facts.sqlite): one SQLite table per Table, `item_id TEXT NOT NULL` first, then the columns as
# INTEGER (uint, int, bool, enum: the stored integer) or TEXT (str, item: an item_id); NULL = absent. One-row tables:
# primary key item_id; many-row tables: a plain table (their (item_id, *order) is unique by `check_rows`, NULLs allowed). `meta(k, v)`: format, section_handles, registry (the atlas digests it was
# linked on), and `source:<key>` = the stamp of every source file read.
# ---------------------------------------------------------------------------------------------------------------------


def sidecar_ddl(t: Table) -> str:
    cols = ["item_id TEXT NOT NULL"] + [
        f"\"{c.name}\" {'TEXT' if c.kind in ('str', 'item') else 'INTEGER'}{' NOT NULL' if c.required else ''}"
        for c in t.columns]
    if not t.many:
        return f"CREATE TABLE {t.name} ({', '.join(cols)}, PRIMARY KEY (item_id)) WITHOUT ROWID"
    # a many-row table's order may hold an absent value (an unnamed falls): a WITHOUT ROWID key would make it NOT NULL,
    # so it is a plain table; its key's uniqueness and order are `check_rows`' (SQLite's UNIQUE lets NULLs repeat)
    return f"CREATE TABLE {t.name} ({', '.join(cols)})"


#: the largest value a stored integer may take per kind (a uint beyond it is a quantisation bug, refused)
UINT_MAX = 2 ** 32 - 1


def check_rows(t: Table, rows: list, item_kind: dict) -> list:
    """The problems with `rows` (each a tuple `(item_id, *columns)` in column order) for table `t`, as strings: unknown
    item, wrong water kind, a required column absent, a value of the wrong type or out of range, an enum index out of
    its enum, a duplicate key, rows not sorted by (item_id, *order). Empty = the rows are the contract's."""
    out = []
    n = len(t.columns)
    ix = {c.name: i + 1 for i, c in enumerate(t.columns)}
    keys = [(r[0], *(r[ix[o]] for o in t.order)) for r in rows]
    if keys != sorted(keys, key=lambda k: tuple((x is None, x) for x in k)):
        out.append(f"{t.name}: rows not sorted by (item_id, {', '.join(t.order)})")
    if len(set(keys)) != len(keys):
        out.append(f"{t.name}: {len(keys) - len(set(keys))} duplicate key(s)")
    if not t.many and len({k[0] for k in keys}) != len(keys):
        out.append(f"{t.name}: one-row table with several rows for a water")
    for r in rows:
        if len(r) != n + 1:
            out.append(f"{t.name}: row {r[:1]} has {len(r) - 1} values, the table {n}")
            continue
        k = item_kind.get(r[0])
        if k is None:
            out.append(f"{t.name}: {r[0]} is no item of the atlas")
        elif k not in t.kinds:
            out.append(f"{t.name}: {r[0]} is a {k}, the table holds {t.kinds}")
        for c, v in zip(t.columns, r[1:]):
            if v is None:
                if c.required:
                    out.append(f"{t.name}.{c.name}: absent on {r[0]}")
                continue
            if c.kind in ("str", "item"):
                if not isinstance(v, str) or not v:
                    out.append(f"{t.name}.{c.name}: {v!r} on {r[0]} is not a non-empty string")
                elif c.kind == "item" and v not in item_kind:
                    out.append(f"{t.name}.{c.name}: {v} on {r[0]} is no item of the atlas")
                continue
            if not isinstance(v, int) or isinstance(v, bool):
                out.append(f"{t.name}.{c.name}: {v!r} on {r[0]} is not an int")
            elif c.kind == "bool" and v not in (0, 1):
                out.append(f"{t.name}.{c.name}: {v} on {r[0]} is not 0/1")
            elif c.kind == "enum" and not 0 <= v < len(ENUMS[c.enum]):
                out.append(f"{t.name}.{c.name}: {v} on {r[0]} is outside {c.enum}")
            elif c.kind == "uint" and not 0 <= v <= UINT_MAX:
                out.append(f"{t.name}.{c.name}: {v} on {r[0]} is outside 0..{UINT_MAX}")
            elif c.kind == "int" and not -UINT_MAX <= v <= UINT_MAX:
                out.append(f"{t.name}.{c.name}: {v} on {r[0]} is out of range")
    return out


# ---------------------------------------------------------------------------------------------------------------------
# THE RELEASE FILE (water-facts/1): little-endian, varints LEB128
# (`deliver/binary.py`). Measured as the size lane's "columnar" (size/scripts/wfpack.py); gzip -9 in the release.
#
#   magic     b"BCWF"
#   version   u8 = 1
#   handles   8 bytes: the bundle's meta.section_handles (16 hex digits) as raw bytes (as lake-facts)
#   items     8 bytes: core's meta.items_digest (16 hex: sha256 of the item_ids joined by "\n" in ord order), so a
#             decoder refuses facts cut against another core (ords are per release)
#   n_items   varint: core's item count (every ord < n_items)
#   strings   varint count, then each string's UTF-8 byte length (varint), then all the bytes; sorted, distinct
#   tables    varint count, then per table: varint table id (its index in `file_tables(file)`), varint body length,
#             the body. A table with no rows is not written; an unknown id is refused.
#
#   body      varint n_waters, varint n_rows (= n_waters for a one-row table)
#             the ord column: u8 coding (0 gaps: varint (ord - previous ord - 1), first from -1; 1 bitmap of
#               ceil(n_items / 8) bytes, bit i = ord i), varint length, bytes
#             many-row tables: rows per water, as a value column of (count - 1), coded as below
#             then each column, in contract order: u8 coding, varint length, bytes
#
#   value codings (n = the column's row count; a value is the stored integer: an int column zigzagged first,
#   (v << 1) ^ (v >> 63); a str column the string's index; an item column the other water's ord):
#     0 varint        per row varint(v + 1), 0 = absent
#     1 presence      ceil(n / 8) bytes present-bits, then varint(v) per present row
#     2 planes        u8 width w, then w byte planes of (v + 1) (all low bytes, then the next ...), 0 = absent
#     3 pres_planes   present-bits, u8 width w, then w byte planes of v over the present rows
#     4 bitset        ceil(n / 8) bytes, bit = v; only for a column with no absent row and values 0/1
#     5 delta         per row: 0 = absent, else varint(zigzag(v - previous present v) + 1), previous from 0
#   The encoder picks per column the coding of least gzip -9 size (ties: least raw size, then lowest id):
#   deterministic, so two runs on the same sidecar write the same bytes (AGENTS 19).
# ---------------------------------------------------------------------------------------------------------------------

MAGIC = b"BCWF"
LAYOUT_VERSION = 1
CODINGS = ("varint", "presence", "planes", "pres_planes", "bitset", "delta")
ORD_CODINGS = ("gaps", "bitmap")
