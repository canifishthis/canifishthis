"""(T1332) THE WATER FACTS CONTRACT: every table, column, unit and quantisation the Info tab's facts ship in, the fetched
source each comes from, and the three release files they are packed into. Written FIRST, by the lead; the fetchers, the
two builders and the format/app lane build against it and never change it alone (a change is the lead's, here, once).

The spec this restates (ranks, coverage, one source per fact, the overlaps resolved): T1332 SPEC.md, `size/report.md`
(the research folder, git-ignored). A fact the data does not hold is ABSENT (None), never a guess (AGENTS 32).

THE DATA FLOW (IMPLEMENT.md "the clean way", the obstacles layer's pattern):

    data/fetch_data.py  ->  SOURCE/<topic>/...          RAW, one file per source with its *.source.json (`SOURCES`)
    facts stage         ->  GENERATED.water_facts/      LINKED: the raw files + the atlas registry -> one sidecar,
                            water_facts.sqlite           keyed by item_id (durable, AGENTS 5), values QUANTISED here
    deliver water_facts ->  bundle dir / water-facts.bin PACKED: item_id -> core's `item.ord`, ONE file; a lake's chart depth
                            and its measured shallow share (T1930) come in here, from the tiles' placed depth set
    release             ->  water-facts                  registered in `release/contract.FILES` (OPTIONAL)
    app                 ->  core/src/waterFacts.ts       decoded, `WaterSource.waterFacts()`, a `@app/ui` hook; no UI

The sidecar never holds an `ord`: ords are assigned by the bundle (`deliver/bundle/build.py`, the only place) and are
per release. The link is made in the build (never at fetch time) because item ids come from the atlas registry.

Owner defaults taken while their calls are open (T1332 ## Owner): thermalscapes 2001-2020; the rank-5 list dropped
(gradient, magnitude, culvert counts, lake pH / TDS / O2 / temperature / colour / H2S, fee / trailer / motor tags);
rank-4 fields kept (drainage, elevations, rapids, shoreline). Salmon CO / CM / SK / PK are in "fish seen here" (owner
2026-11-30). The public access POINTS of a water ship here too (`access_points`, owner 2026-11-30: "we want the data
in this release"): the Info map draws them; the T1119 basemap layer stays its own ticket.
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Optional, Tuple

from pipeline.common.curated import SOURCE, SOURCE_LAYERS
from pipeline.common import sources as registry

from pipeline.deliver.salmon import SPECIES as SALMON_SPECIES
from pipeline.regs.parsing.catalogue_parts.species import BOOK_SPECIES

#: the sidecar's format (its `meta.format`); a change of any table below is a new number
SIDECAR_FORMAT = "water-facts-sidecar/4"           # 2: + access_points; 3: + its possibly_private (T1354); 4: + park_near (T1939)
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
    # (T1939, Dawson 2026-12-25 "We want name in 1.1.0") A FILE OF ITS OWN, on purpose: app 1.0.0 refuses `water-facts` with a table it does not
    # know, and the live release must stay one it reads; a file its contract does not name it leaves alone. Its table moves into the one file with
    # that file's next number, once 1.0.0 is no longer served.
    "water-parks": ("water-facts/1", frozenset({OGL})),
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
#: what a public access point is (the Info map's marks, in the legend's order)
ACCESS_KIND = ("launch", "dock", "marina", "camp")
#: whose point it is: Recreation Sites and Trails BC (OGL-BC) or OpenStreetMap (ODbL)
ACCESS_SOURCE = ("rec", "osm")

ENUMS: dict[str, Tuple[str, ...]] = {"species": SPECIES, "reach": REACH, "size_word": SIZE_WORDS,
                                     "launch_type": LAUNCH_TYPE, "road": ROAD, "depth_source": DEPTH_SOURCE,
                                     "access_kind": ACCESS_KIND, "access_source": ACCESS_SOURCE}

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
    #: a table whose ROWS carry different licences: ((member of its `source` enum column, that row's licence), ...),
    #: one pair per member in enum order; `licence` is then the strictest of them (the share-alike one). Empty: every
    #: row is `licence`'s
    licence_by_source: Tuple[Tuple[str, str], ...] = ()

    def __post_init__(self):
        lic = RELEASE_FILES[self.file][1]
        if self.licence not in lic:
            raise ValueError(f"table {self.name}: licence {self.licence} cannot go in {self.file} ({sorted(lic)})")
        if self.licence_by_source:
            src = next((c for c in self.columns if c.name == "source" and c.kind == "enum"), None)
            if src is None or tuple(k for k, _ in self.licence_by_source) != ENUMS[src.enum]:
                raise ValueError(f"table {self.name}: licence_by_source names each member of its `source` enum")
            if not {v for _, v in self.licence_by_source} <= lic or self.licence not in dict(self.licence_by_source).values():
                raise ValueError(f"table {self.name}: a row licence cannot go in {self.file}, or `licence` is none of them")
        names = [c.name for c in self.columns]
        if len(set(names)) != len(names) or "item_id" in names:
            raise ValueError(f"table {self.name}: duplicate or reserved column")
        if not set(self.order) <= set(names) or (self.many and not self.order):
            raise ValueError(f"table {self.name}: a many-row table orders its rows by its own columns")


C = Column
KM = "0.1 km from the stream's mouth along its main stem"
#: a position's unit: longitude / latitude (WGS 84) in 1e-5 degrees (~1.1 m north-south)
DEG5 = "1e-5 degree (WGS 84)"

TABLES: Tuple[Table, ...] = (
    # ---- both kinds ---------------------------------------------------------------------------------------------
    Table("species", "water-facts", OGL, True, (
        C("sp", "enum", enum="species", required=True),
        C("last_year", "uint", "year - 1900", doc="newest dated observation; None: every record undated"),
        C("spawn", "bool", required=True, doc="a spawning stage seen (S, SPL, SPM, SPE)"),
    ), ("fish_observations", "streams", "lakes", "wetlands", "manmade_waterbodies"), "species", order=("sp",),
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
    ), ("fiss_obstacles", "fwa_obstructions"), "barriers", order=("km", "name"), kinds=("stream",),
        doc="Falls (rank 2), shown when named or >= 5 m; FISS position + height, FWA name. One falls from several "
            "sources: 100 m on one line, or the same name within 1 km. A falls leaning on OSM goes to falls_osm."),
    Table("dams", "water-facts", OGL, True, (
        C("km", "uint", KM, required=True), C("name", "str"), C("height_m", "uint", "1 m"),
    ), ("dams", "fiss_obstacles", "fwa_obstructions"), "barriers", order=("km", "name"),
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
        C("length", "uint", "0.1 km", doc="main stem in B.C. (the blue line with the largest drainage), without the lake it starts from"),
        C("drainage", "uint", "2 significant figures: code = 90 * (e + 2) + (m - 10), area ~= m * 10**e / 10 km2",
          doc="FWA named watershed AREA_HA at the mouth (rank 4); None where the item starts part-way up its line"),
        C("mouth_elev", "int", "1 m", doc="FWA line Z at the mouth"),
        C("source_rise", "int", "1 m", doc="source elevation minus mouth_elev, never negative: both are left out where the source reads lower"),
        C("aug_temp_mouth", "uint", "0.1 degC", doc="MODELLED mean August water temperature 2001-2020 at the mouth"),
        C("aug_temp_warmest", "uint", "0.1 degC", doc="the warmest reach's, minus aug_temp_mouth (>= 0)"),
    ), ("streams", "named_watersheds", "thermalscapes"), "streams", kinds=("stream",),
        doc="Size word (rank 1), main-stem length (1), August temperature (2, labelled modelled), drainage area and "
            "elevations (4). Flows into, gauged since and named tributaries ship already (water_exit, gauge_stats)."),
    Table("stream_lakes", "water-facts", OGL, True, (
        C("km", "uint", KM, required=True), C("lake", "item", required=True),
    ), ("streams",), "streams", order=("km", "lake"), kinds=("stream",),
        doc="Lakes it runs through (rank 3): FWA WATERBODY_KEY on the main stem, mouth first."),

    # ---- lakes (Build B) ----------------------------------------------------------------------------------------
    Table("lake", "water-facts", OGL, False, (
        C("max_depth", "uint", "0.1 m"),
        C("max_depth_source", "enum", enum="depth_source", doc="set by the deliver step only: the sidecar holds the "
          "survey's (\"survey\"); deliver fills \"chart\" from lake-facts where no survey holds a depth"),
        C("max_depth_year", "uint", "year - 1900"),
        C("mean_depth", "uint", "0.1 m"), C("mean_depth_year", "uint", "year - 1900"),
        C("secchi", "uint", "0.1 m", doc="water clarity"), C("secchi_year", "uint", "year - 1900"),
        C("shoal_pct", "uint", "1 %", doc="the part shallower than 6 m; deliver puts the share measured from the drawn depth "
          "lines in place of the survey's where a chart says one (T1930)"), C("shoal_year", "uint", "year - 1900"),
        C("elevation", "int", "1 m", doc="FWA: the Z of the lake's streams at its outlet (the polygons carry no Z)"),
        C("shoreline", "uint", "0.1 km", doc="FWA GEOMETRY_Length"),
        C("survey_report", "uint", "ACAT reportId (the app holds the URL prefix)"),
    ), ("lake_surveys", "lakes", "manmade_waterbodies", "streams"), "lakes", kinds=("lake",),
        doc="Max depth (rank 1), mean depth and elevation (2), Secchi (3), shoal %, shoreline, report link (4). "
            "Each survey value is the LATEST survey holding it, with that survey's year (the shoal %: see its column). Sentinels dropped: max "
            "> 520 m, mean >= 9999 or > max, Secchi >= 99.9 or > 40 m. Area ships already (item.area_ha)."),

    # ---- access (Build B): two tables by licence, combined only at display --------------------------------------
    Table("access", "water-facts", OGL, False, (
        C("launches", "uint", "count", doc="public boat launches (Rec Sites)"),
        C("launch_type", "enum", enum="launch_type"),
        C("road", "enum", enum="road"),
        C("camp_sites", "uint", "count", doc="Rec Sites NUM_CAMP_SITES at the water"),
        C("park_camping", "bool", doc="(T1354) a BC Parks park with active camping holds the water (1) or only comes within "
          "50 m of it (0, T1939; an app before 1.1.0 then says nothing). The feed has no campground point: the park, not a campground, "
          "is there or near"),
        C("dock", "bool", doc="a public dock (Rec Sites)"),
    ), ("rec_sites", "bc_parks", "provincial_parks", "lakes", "manmade_waterbodies", "wetlands", "streams"),
        "access",
        doc="Public launch (rank 1 on lakes), road access and campground (2), dock (3). Public only (owner: \"make "
            "sure lakes only have public marina/dock etc.\"). A row with every value empty is not written."),
    Table("access_osm", "water-facts", ODBL, False, (
        C("launches", "uint", "count", doc="public OSM slipways no Rec Sites launch stands within 150 m of"),
        C("launch_type", "enum", enum="launch_type"),
        C("marina", "bool", doc="a public leisure=marina"),
        C("dock", "bool", doc="a pier / fishing platform with a public signal, not part of a launch or marina"),
    ), ("osm_access", "rec_sites", "provincial_parks", "parcels_by_owner_type", "lakes", "manmade_waterbodies", "wetlands",
        "streams"), "access",
        doc="OSM's share of access: launches Rec Sites lacks, public marinas (rank 4), public piers (3)."),
    Table("falls_osm", "water-facts", ODBL, True, (
        C("km", "uint", KM, required=True), C("name", "str"), C("height_m", "uint", "1 m"),
    ), ("osm_access", "fiss_obstacles", "fwa_obstructions"), "barriers", order=("km", "name"), kinds=("stream",),
        doc="A shown falls whose position, name or height leans on OSM."),

    # ---- CABD (Build A) -----------------------------------------------------------------------------------------
    Table("fishways", "water-facts", CABD, True, (
        C("km", "uint", KM, required=True), C("name", "str"),
    ), ("cabd_fishways",), "barriers", order=("km", "name"), kinds=("stream",),
        doc="Fishways (rank 3), NOT A COMPLETE LIST (owner 2026-11-30): one listed is a fishway; none listed is no "
            "claim of none."),

    # ---- access positions (stage C, owner 2026-11-30: "we want the data in this release") -----------------------
    # LAST in the file so every earlier table keeps its id
    Table("access_points", "water-facts", ODBL, True, (
        C("kind", "enum", enum="access_kind", required=True),
        C("lon", "int", DEG5, required=True),
        C("lat", "int", DEG5, required=True),
        C("name", "str", doc="the Rec Sites site's name or the OSM name tag"),
        C("source", "enum", enum="access_source", required=True),
        C("camp_sites", "uint", "count", doc="a Rec Sites campground's NUM_CAMP_SITES (camp only)"),
        C("possibly_private", "bool", doc="(T1354, owner 2026-11-30) an OSM launch, marina or pier kept only because "
          "a private parcel within 30 m was its one reason to drop: shown as possibly private, counted in no count"),
    ), ("rec_sites", "osm_access", "provincial_parks", "parcels_by_owner_type", "lakes", "manmade_waterbodies",
        "wetlands", "streams"), "access", order=("lon", "lat", "kind", "source", "name"),
        licence_by_source=(("rec", OGL), ("osm", ODBL)),
        doc="Where the public launches, docks, marinas and campgrounds are, for the Info map: the SAME matched, "
            "public points `access` and `access_osm` count, plus the OSM points flagged `possibly_private` that no "
            "count counts (T1354) (a Rec Sites site with a launch, a dock and a "
            "campground is three points at its centre; an OSM slipway within 150 m of a Rec Sites launch and a pier "
            "within 100 m of a launch or marina are not points of their own). ROWS BY LICENCE: source rec is OGL-BC, "
            "source osm is ODbL (\"© OpenStreetMap contributors\"). BC Parks camping (`access.park_camping`) has no "
            "point; OSM campsites are dropped."),
    Table("park_near", "water-parks", OGL, False, (
        C("name", "str", required=True, doc="the park, as BC Parks writes it; a second name in square brackets \"[a.k.a. B]\" stands as \"(B)\""),
    ), ("bc_parks", "provincial_parks", "lakes", "manmade_waterbodies", "wetlands", "streams"), "access",
        doc="(T1939) The park with active camping a water is only NEAR: a row exactly where `access.park_camping` is 0. Of several, the first "
            "by name (all are within 50 m)."),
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
    """A fetched source the contract names. A GeoPackage layer of the T1333 layout is keyed by its layer's name
    (`curated.SOURCE_LAYERS`) and has no `dest`: its file comes from `SOURCE.layer(key)`, no second table of paths
    here. Any other source has `dest`, a `curated.Source` field (`<SOURCE.field>`), and `layer` only for a GeoPackage
    outside the layout (the habitat model's `model_access`)."""
    key: str
    dest: Optional[str]
    #: layer inside dest (a gpkg outside `SOURCE_LAYERS`) or None
    layer: Optional[str]
    #: (T1333) its dataset's licence and its credit row's words (`pipeline.common.sources`): derived, never typed here
    licence: str
    #: the credit line, for the Credits page and NOTICE, word for word
    credit: str
    #: the `data/fetch_data.py --layers` key (a `datasets()` entry) that fetches it. A key no entry has is refused by
    #: test_fetch_water_facts.py, so a missing-file message never names a fetch that does not exist
    fetch: str
    doc: str = ""


def _field(name: str) -> str:
    """`dest` of a source that is a `curated.Source` field."""
    return f"<SOURCE.{name}>"


def _dataset(field: str) -> registry.Dataset:
    """(T1333) The registry dataset of the file a source reads (its `curated.Source` field: one dataset per file)."""
    return registry.DATASETS[field]


def _layout(key: str, doc: str) -> Source:
    """A GeoPackage layer of the layout: keyed, fetched and read by its `SOURCE_LAYERS` name; its licence and credit
    its file's dataset's."""
    d = _dataset(SOURCE_LAYERS[key])
    return Source(key, None, None, d.licence, registry.credit_line(d.key), key, doc)


def _file(key: str, field: str, layer: Optional[str], fetch: str, doc: str) -> Source:
    """A source read by its `curated.Source` field; its licence and credit that file's dataset's."""
    d = _dataset(field)
    return Source(key, _field(field), layer, d.licence, registry.credit_line(d.key), fetch, doc)


#: the `OWNER_TYPE` of the one `parcels_by_owner_type` polygon the access rule reads (T1333: the parcel-level layer
#: was deleted as stale; the dissolved polygon covers the same ground, and a distance to it is the nearest parcel's)
PRIVATE_OWNER = "Private"
SOURCES: Tuple[Source, ...] = (
    _layout("fish_observations", "WHSE_FISH.FISS_FISH_OBSRVTN_PNT_SP, whole (~382k points)"),
    _layout("lake_surveys", "WHSE_FISH.FISS_LAKE_SURVEYS_SVW"),
    _layout("rec_sites", "Rec Sites points, structures, access; NO operator or phone fields"),
    _file("bc_parks", "parks_api", None, "parks_api",
          "BC Parks API (protected areas, facilities, camping types), fetched at build time only, never live"),
    _file("osm_access", "access_points", None, "access_points",
          "Overpass snapshot: slipways, marinas, piers, fishing platforms, waterfalls (all tags + way/relation centres)"),
    _layout("fiss_obstacles", "also the obstacles tile layer's (T173)"),
    _layout("dams", "also the obstacles tile layer's (T173)"),
    _layout("fwa_obstructions", "WHSE_BASEMAPPING.FWA_OBSTRUCTIONS_SP (falls, rapids, dams; carries its own blue line + "
            "measure)"),
    _file("habitat_access", "habitat_access", "model_access", "habitat_access",
          "the Province's copy (bchamp object store) of the salmon / steelhead accessibility model per segment, with its "
          "dam-downstream flags; the file `regs.steelhead.known_waters` already reads (6.7 GB)"),
    _file("thermalscapes", "thermalscapes", None, "thermalscapes",
          "the Zenodo copy (Dryad refuses automated clients; md5 identical), read in place (/vsizip/)"),
    _file("cabd_fishways", "fishways", None, "fishways", "CABD API, B.C. fishways"),
    # the atlas's own sources
    _layout("streams", "stream order, Z, waterbody key on the main stem"),
    _layout("named_watersheds", "FWA named watersheds AREA_HA"),
    _layout("lakes", "lake polygons (GEOMETRY_Length; they carry no Z: a lake's elevation is its streams' outlet Z)"),
    _layout("manmade_waterbodies", "manmade waterbodies (reservoirs: Williston, Koocanusa ...), the lakes' columns"),
    _layout("wetlands", "wetland polygons (access matching)"),
    _layout("provincial_parks", "park polygons: the BC Parks camping tie and the in-a-park public signal"),
    _layout("parcels_by_owner_type", f"its {PRIVATE_OWNER!r} polygon (every private parcel, dissolved): the access "
            "public rule (a private parcel within 30 m / 2 m)"),
)
SOURCE_BY_KEY = {s.key: s for s in SOURCES}
assert all(t.licence in registry.LICENCES for t in TABLES), "a table's licence is not a registry licence"
assert len(SOURCE_BY_KEY) == len(SOURCES)
assert all(k in SOURCE_BY_KEY for t in TABLES for k in t.sources), "a table names an undeclared source"
assert all((s.dest is None) == (s.key in SOURCE_LAYERS) for s in SOURCES), \
    "a layout layer is keyed by its SOURCE_LAYERS name and has no dest; any other source has one"


def source_path(s: Source) -> Path:
    """The file a source is read from: its layout layer's file, else its `curated.Source` field."""
    if s.dest is None:
        return Path(SOURCE.layer(s.key)[0])
    return Path(getattr(SOURCE, s.dest[len("<SOURCE."):-1]))


def source_layer(s: Source) -> Optional[str]:
    """The layer inside it: a layout layer's own name, else the source's own `layer`."""
    return s.key if s.dest is None else s.layer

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
