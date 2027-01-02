"""(T1333) THE ONE SOURCE REGISTRY: every source the app's output depends on, its licence, its publisher, its credit on
the app's Sources and licences page, and its section of the root NOTICE. Everything else reads these tables; nothing
types a licence, a publisher or a credit again.

    LICENCES     id -> the licence: its name, SPDX id where SPDX has one, its url, the words it asks for
    PUBLISHERS   id -> who publishes the data, as the app names them
    CREDITS      the app's credit rows (`licences.ts` LICENCE_ROWS), in the page's order: identity only
    DATASETS     every source: a FILE under data/source (fetched or saved), a LIVE feed the worker or the app reads,
                 or a BUILD-only input outside data/source. Its licence, publisher, credit rows, NOTICE section, the
                 manifest `sources` key when the release dates it, and what it `shows` in the app
    credit_rows  the credits page, COMPOSED: each row's words and files from the datasets that name it (`sentence`,
                 the one composition NOTICE and the ODbL page use too); `pipeline.tools.emit.sources` writes it
    NOTICE_SECTIONS, ODBL_COMMITTED, ODBL_BUILT
                 what `python -m pipeline.tools.emit.notice` writes into NOTICE and data/LICENSE-ODbL.md

Derived from here: each `data/fetch_data.py` `datasets()` entry's `licence` (`record`), the `_licence` record of each
`<stem>.source.json`, `pipeline.atlas.water_facts.schema.SOURCES`' licence and credit, the manifest's `SOURCE_KEYS`,
NOTICE and data/LICENSE-ODbL.md, and the app's side: `python -m pipeline.tools.emit.sources` writes
app/packages/core/src/sources.generated.ts (the licences, the publishers, the credit rows), which the Sources and
licences page, the map's credits and the Sources words read (T1333 step 3b).

A NEW SOURCE is one `Dataset` here (and, when fetched, one `datasets()` entry naming it). A new OpenStreetMap-derived
table or file is one `OdbFile` row in `ODBL_BUILT` (shipped from a fetched layer) or `ODBL_COMMITTED` (a file in git),
then `python -m pipeline.tools.emit.notice`.

Licences: settled by the owner 2026-11-30 ("Yes, settle as listed"): river forecasts under the Province's copyright
terms with the River Forecast Centre's verbatim wording; the survey sheets and PDFs OGL-BC; the PFMA areas and national
parks OGL-BC; the Terrain Tiles credited as their sources ask. Then the lake depth VECTOR charts: "change the vector
charts from written permission to access only is acceptable risk and we assume under similar ogl bc data catalogue"
(OGL-BC, like the other Access Only layers). Not legal advice: the owner's decisions, recorded.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Optional, Tuple

from pipeline.common.curated import At, Source as _Fields

# ---------------------------------------------------------------------------------------------------------------------
# Licences
# ---------------------------------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Licence:
    id: str
    #: the licence's name, as the app's Sources page labels it
    name: str
    #: the licence text
    url: Optional[str]
    #: the words the licence itself asks for, verbatim; None: the dataset's own credit row says them
    attribution: Optional[str]
    #: the SPDX id, where SPDX has one (a record then carries `spdx`, else `name`)
    spdx: Optional[str] = None
    #: the link the attribution points at, when it is not the licence text (ODbL: OpenStreetMap's copyright page)
    link: Optional[str] = None
    #: the app's key for it (the generated `LICENCES`, `pipeline.tools.emit.sources`)
    app: str = ""
    #: the short name a map credit links ("OGL-BC"), where the app uses one
    short: Optional[str] = None
    #: the repo file that lists what is under it (ODbL)
    notice: Optional[str] = None


#: the OGL-BC page the Province serves today (the `/data/open-data/...` address the app linked redirects here,
#: checked 2026-11-30); the required words use an en dash, as the licence prints them
OGL_BC_URL = "https://www2.gov.bc.ca/gov/content/data/policy-standards/data-policies/open-data/open-government-licence-bc"
OGL_CA_URL = "https://open.canada.ca/en/open-government-licence-canada"
ODBL_URL = "https://opendatacommons.org/licenses/odbl/1-0/"
OSM_COPYRIGHT = "https://www.openstreetmap.org/copyright"
BC_COPYRIGHT = "https://www2.gov.bc.ca/gov/content/home/copyright"
KINGS_PRINTER_URL = "https://www.bclaws.gov.bc.ca/standards/Licence.html"
ODBL_NOTICE = "data/LICENSE-ODbL.md"  # path-label: the repo-relative name written into each record, never opened

_L = (
    Licence("OGL-BC", "Open Government Licence – British Columbia", OGL_BC_URL,
            "Contains information licensed under the Open Government Licence – British Columbia.", app="oglBc",
            short="OGL-BC"),
    Licence("OGL-Canada-2.0", "Open Government Licence – Canada", OGL_CA_URL,
            "Contains information licensed under the Open Government Licence – Canada.", spdx="OGL-Canada-2.0",
            app="oglCanada", short="OGL-Canada"),
    Licence("ODbL-1.0", "Open Database License (ODbL) 1.0", ODBL_URL, "© OpenStreetMap contributors",
            spdx="ODbL-1.0", link=OSM_COPYRIGHT, app="odbl", notice=ODBL_NOTICE),
    Licence("BC-Copyright", "Province of British Columbia copyright terms", BC_COPYRIGHT, None, app="bcCopyright"),
    # (T1942) the law's own site: its licence, and the statement it asks for, verbatim (read 2026-12-24)
    Licence("Kings-Printer-BC", "King's Printer Licence – British Columbia", KINGS_PRINTER_URL,
            "These materials contain information that has been derived from information originally made available by the "
            "Province of British Columbia at: http://www.bclaws.gov.bc.ca and this information is being used in accordance "
            "with the King's Printer Licence – British Columbia available at: "
            "https://www.bclaws.gov.bc.ca/standards/Licence.html. They have not, however, been produced in affiliation "
            "with, or with the endorsement of, the Province of British Columbia and THESE MATERIALS ARE NOT AN OFFICIAL "
            "VERSION.", app="kingsPrinterBc"),
    Licence("Canada-Terms", "Government of Canada terms and conditions (non-commercial reproduction)",
            "https://www.dfo-mpo.gc.ca/terms-avis/terms-conditions-avis-eng.htm", None, app="canadaTerms"),
    # (T2190) the open weather data behind our own river forecast: not the OGL (read 2027-01-01, version 2.1.1)
    Licence("ECCC-Data", "Environment and Climate Change Canada Data Services End-use Licence",
            "https://github.com/ECCC-MSC/open-data/blob/master/docs/licence/readme_en.md",
            "Contains information licenced under the Data Server End-use Licence of Environment and Climate Change Canada.",
            app="ecccData"),
    # (T2190) the two Copernicus notices behind the clarity estimates, word for word; the heights were changed by us
    Licence("Copernicus-Sentinel", "Copernicus Sentinel data legal notice",
            "https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice",
            "Contains modified Copernicus Sentinel data 2017-2026", app="sentinel"),
    Licence("Copernicus-DEM", "Copernicus DEM licence",
            "https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM",
            "produced using Copernicus WorldDEM-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided "
            "under COPERNICUS by the European Union and ESA; all rights reserved", app="copernicusDem"),
    Licence("CC-BY-4.0", "Creative Commons Attribution 4.0 (CC BY 4.0)", "https://creativecommons.org/licenses/by/4.0/",
            None, spdx="CC-BY-4.0", app="ccBy", short="CC BY 4.0"),
    Licence("CC0-1.0", "Creative Commons Zero (CC0 1.0)", "https://creativecommons.org/publicdomain/zero/1.0/", None,
            spdx="CC0-1.0", app="cc0"),
    Licence("CC-BY-NC-SA-4.0", "Creative Commons Attribution-NonCommercial-ShareAlike 4.0 (CC BY-NC-SA 4.0)",
            "https://creativecommons.org/licenses/by-nc-sa/4.0/", None, spdx="CC-BY-NC-SA-4.0", app="ccBySaNc"),
    Licence("CC-BY-NC-4.0", "Creative Commons Attribution-NonCommercial 4.0 (CC BY-NC 4.0)",
            "https://creativecommons.org/licenses/by-nc/4.0/", None, spdx="CC-BY-NC-4.0", app="ccByNc"),
    Licence("Esri-Terms", "Esri Master Agreement / World Imagery terms of use",
            "https://www.esri.com/en-us/legal/terms/full-master-agreement", None, app="esri"),
    # (T1411) the phone apps' satellite on a Mapbox build (Mapbox Satellite through the Maps SDK)
    Licence("Mapbox-Terms", "Mapbox Terms of Service", "https://www.mapbox.com/legal/tos", None, app="mapbox"),
    # (T162) credited by name: no open licence is published for it, so the row claims none
    Licence("PSF-Copyright", "© Pacific Salmon Foundation", None, None, app="psfCopyright"),
    # (T200) credited by name, as PSF
    Licence("FFSBC-Copyright", "© Freshwater Fisheries Society of BC", None, None, app="ffsbcCopyright"),
    # (T1796) credited by name: no licence or reuse terms are published, so the row claims none
    Licence("BCFJ-Copyright", "© BC Fishing Journal", "https://www.bcfishingjournal.com/", None, app="bcfjCopyright"),
    # (T1428) the two painted fish on the map's Game fish | Salmon switch: works of US federal employees, no copyright
    Licence("PD-USGov", "Public domain (a work of the United States federal government)",
            "https://www.usa.gov/government-copyright", None, app="pdUsGov"),
    # (T2190) NOAA, NASA and U.S. Geological Survey records: open, each asks to be named
    Licence("US-Open-Data", "Public domain (a work of the United States federal government)",
            "https://www.usa.gov/government-copyright",
            "NOAA GFS and GEFS. Daymet V4 R1, ORNL DAAC, doi 10.3334/ORNLDAAC/2129. NASA POWER Project, Langley Research Center. "
            "U.S. Geological Survey.", app="usOpenData"),
    Licence("ISC", "ISC licence", "https://lucide.dev/license", None, spdx="ISC", app="isc"),
    Licence("OGL-Abbotsford", "City of Abbotsford Open Data Licence",
            "https://opendata-abbotsford.hub.arcgis.com/pages/city-of-abbotsford-open-data-licence",
            "Contains information licenced under the Open Government Licence – City of Abbotsford.",
            app="oglAbbotsford"),
    # Burnaby's page asks for the B.C. words (as NOTICE has said since T235; not re-checked, T1333 audit)
    Licence("OGL-Burnaby", "Open Government Licence – City of Burnaby", "https://data.burnaby.ca/pages/open-government-licence",
            "Contains information licensed under the Open Government Licence – British Columbia.", app="oglBurnaby"),
    Licence("OGL-PortMoody", "Open Government Licence – Port Moody (Open Data Terms of Use)",
            "https://www.portmoody.ca/city-government/open-data-portal/open-data-terms-of-use/",
            "Contains information licensed under the Open Government Licence – Port Moody.", app="oglPortMoody"),
    Licence("OGL-Squamish", "Open Government Licence – Squamish",
            "https://squamish.ca/government-and-administration/maps-and-data/open-data/",
            "Contains information licensed under the Open Government Licence – Squamish.", app="oglSquamish"),
    # (T1723) the words are the Province's own record of these outlines; the City's licence page did not open from the cloud
    Licence("OGL-Chilliwack", "Open Government Licence – City of Chilliwack",
            "https://opendata.chilliwack.com/Chilliwack_Open_Data_License/Open_Data_License-City_of_Chilliwack.pdf",
            "Contains information licensed under the Open Government Licence – City of Chilliwack.", app="oglChilliwack"),
    # (owner 2026-11-30) the AWS Terrain Tiles: each source the tiles are made from asks for its own credit; the lines
    # below are those of the sources that cover British Columbia and its border, from the tiles' attribution page
    Licence("Terrain-Tiles", "Terrain Tiles attribution terms (Mapzen, AWS Open Data)",
            "https://github.com/tilezen/joerd/blob/master/docs/attribution.md",
            "Canada terrain data contains information licensed under the Open Government Licence – Canada; United "
            "States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological "
            "Survey; Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration.",
            app="terrainTiles"),
)
LICENCES = {lic.id: lic for lic in _L}

# ---------------------------------------------------------------------------------------------------------------------
# Publishers
# ---------------------------------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Publisher:
    id: str
    name: str
    #: the app writes "© <name>" (the licence asks for it so), else the bare name
    copyright: bool = False
    #: (T1380) the plain name the Sources page groups its rows under, when `name` is a credit line or a citation
    group: Optional[str] = None

    @property
    def heading(self) -> str:
        return self.group or self.name

    @property
    def display(self) -> str:
        return f"© {self.name}" if self.copyright else self.name


_P = (
    Publisher("province", "Province of British Columbia"),
    Publisher("dfo", "Fisheries and Oceans Canada"),
    Publisher("eccc", "Environment and Climate Change Canada"),
    Publisher("noaa", "U.S. National Oceanic and Atmospheric Administration (NOAA)", group="NOAA"),
    Publisher("nasa", "NASA (ORNL DAAC; Langley Research Center)", group="NASA"),
    Publisher("usgs", "U.S. Geological Survey"),
    Publisher("isric", "ISRIC World Soil Information"),
    Publisher("caravan_qual", "Jones, Kratzert and van Vliet (Caravan-Qual)", group="Caravan-Qual"),
    Publisher("copernicus", "Copernicus (European Union and ESA)", group="Copernicus"),
    Publisher("ecmwf", "European Centre for Medium-Range Weather Forecasts (ECMWF)"),
    Publisher("nrcan", "Natural Resources Canada"),
    Publisher("rfc", "BC River Forecast Centre"),
    Publisher("osm", "OpenStreetMap contributors", copyright=True),
    Publisher("protomaps", "Protomaps", copyright=True),
    Publisher("abbotsford", "City of Abbotsford"),
    Publisher("burnaby", "City of Burnaby"),
    Publisher("port_moody", "City of Port Moody"),
    Publisher("squamish", "District of Squamish"),
    Publisher("chilliwack", "City of Chilliwack"),
    Publisher("psf", "Pacific Salmon Foundation"),
    Publisher("ffsbc", "Freshwater Fisheries Society of BC"),
    Publisher("bcfj", "BC Fishing Journal"),
    Publisher("gbif", "GBIF.org"),
    Publisher("weller", "Weller, J.D. et al. (2023)", group="J.D. Weller and others"),
    Publisher("cwf", "Canadian Wildlife Federation"),
    Publisher("open_meteo", "Open-Meteo.com"),
    Publisher("esri", "Esri"),
    Publisher("mapbox", "Mapbox"),
    Publisher("lucide", "Lucide Contributors"),
    Publisher("fontawesome", "Fonticons, Inc. (Font Awesome)", group="Fonticons, Inc."),
    Publisher("usfws", "U.S. Fish and Wildlife Service (Duane Raver; Timothy Knepp)", group="U.S. Fish and Wildlife Service"),
    Publisher("mapzen", "Mapzen (Terrain Tiles, AWS Open Data)", group="Mapzen"),
)
PUBLISHERS = {p.id: p for p in _P}

@dataclass(frozen=True)
class OdbFile:
    """One committed OpenStreetMap-derived file: a row of data/LICENSE-ODbL.md (what, where, how taken)."""
    #: its name (a source dataset's key, when it is one)
    key: str
    #: its repo path (a label: printed and linked, never opened here)
    name: str
    what: str
    how: str
    #: the CREDITS row it is shown under (None: not shipped)
    credit: Optional[str] = None
    #: what it puts in the app, in an angler's words, for its credit row (`compose_shows`); None: a dataset says it
    shows: Optional[str] = None


#: the committed OpenStreetMap-derived files, in data/LICENSE-ODbL.md's order
ODBL_COMMITTED: Tuple[OdbFile, ...] = (
    OdbFile("osm_places",
            "data/source/osm/places.json",  # path-label: a repo path printed in LICENSE-ODbL.md, never opened
            "the whole list under `places` (name, alternative names, place kind, population, position). `rank` is this "
            "repo's own ordering.", "Overpass, `data/fetch_data.py` `fetch_osm_places`", "osm"),
    OdbFile("osm_streams",
            "data/source/osm/streams.geojson",  # path-label: a repo path printed in LICENSE-ODbL.md
            "every feature (Northrop Channel, Ruskin Channel)", "Overpass, by hand (T222); the OpenStreetMap API, by hand (T1800)",
            "osm"),
    OdbFile("added_streams",
            "data/curated/waters/added_streams.json",  # path-label: a repo path printed in LICENSE-ODbL.md
            "entries in `streams[]` and `name_variants[]` with `source: \"osm\"` (Northrop Channel, blk "
            "-2300000000; Ruskin Channel, blk 355993381). The other entries come from city layers.", "built from `streams.geojson`", "osm"),
    OdbFile("added_lakes",
            "data/curated/waters/added_lakes.geojson",  # path-label: a repo path printed in LICENSE-ODbL.md
            "features with `properties.source: \"osm\"`: ids 2 Marsh Pond, 3 Children's Fishing Pond, 4 Cheam Lake, "
            "5 Minnekhada Marsh, 6 Cahilty Lake, 26 Surrey Lake, 27 Salish Pond, 30 to 35 Okanagan River Oxbows (their polygons)",
            "Overpass, reviewed by hand 2026-09-03 (26 and 27: 2026-12-22); 30 to 35 the OpenStreetMap API, by hand (T1806)", "osm",
            "thirteen lake and pond outlines"),
    OdbFile("found_names",
            "data/curated/waters/found_names.json",  # path-label: a repo path printed in LICENSE-ODbL.md
            "each `entries[].names[]` record with `source: \"osm\"` (182 names). The `municipal` and `gauge` records "
            "are not OSM data.", "mined from the Protomaps basemap, which is OSM (T224)", "osm", "some local water names"),
    OdbFile("name_variants",
            "data/curated/waters/name_variants.json",  # path-label: a repo path printed in LICENSE-ODbL.md, never opened
            "each `names[]` record with `source_label: \"OpenStreetMap\"` (12 lake names). The file is a plain list, so "
            "each record says it itself, and there is no `_licence` key. The other records are not OSM data.",
            "OpenStreetMap, by hand (T200); each record's `source_ref` is the way it was read from", "osm"),
    OdbFile("cuts",
            "data/curated/waters/cuts.json",  # path-label: a repo path printed in LICENSE-ODbL.md, never opened
            "the anchor `coord` of the 55 splits listed in `_licence.ids`. Each was placed on an OSM bridge, dam, weir, "
            "falls, rail line or road crossing.", "OSM way/node named in the split's `_note`, or an `[osm-candidate]` "
            "road × river intersection", "osm",
            "some bridges, dams and falls where a rule starts or ends"),
    OdbFile("fwa_corrections",
            "data/curated/waters/fwa_corrections.json",  # path-label: a repo path printed in LICENSE-ODbL.md, never opened
            "the points of every `draw` piece (Weaver Creek, way 102443571).", "the OpenStreetMap API, by hand (T1807)", "osm",
            "a short stretch of Weaver Creek"),
    OdbFile("river_places",
            "app/packages/map/src/river-places.json",
            "the entries under `osm` (16 named fishing places). The entries under `bcfj` and `bcgn` are not OSM data.",
            "the OpenStreetMap API, by hand (T1796); each entry's last value is its element", "osm", "some river place names"),
    OdbFile("tidal_landmarks",
            "data/generated/review/tidal/tidal-osm-landmarks.json",  # path-label: a repo path printed in the page
            "every way in `ways` (curation working file, not shipped)", "Overpass, `pipeline/tools/audit/tidal_words.py "
            "osm`"),
)
#: the fetcher, linked from the app's no-access land row
FETCH_DATA = "data/fetch_data.py"  # path-label: a repo path linked from the app's credit row, never opened


# ---------------------------------------------------------------------------------------------------------------------
# The app's credit rows (the Sources and licences page's licence list, in its order)
# ---------------------------------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Credit:
    """(owner 2026-11-30: "we should have credits all combine and generate the credits page from the licenses under the
    hood so they never diverge") A credit row is its identity and its order only: what it SHOWS and the files it links
    are composed from the datasets (and committed ODbL files) that name it (`compose_shows`, `compose_files`)."""
    k: str
    name: str
    #: who publishes it: (PUBLISHERS id, the qualifier the row adds in brackets, or None), joined by "; "
    publisher: Tuple[Tuple[str, Optional[str]], ...]
    licence: str
    #: the words the licence or the publisher asks for, verbatim; None: a credit by name is enough
    wording: Optional[str]
    url: Optional[str]
    #: a sentence about the row itself, after what it shows (when the data is updated, how it is offered)
    note: Optional[str] = None
    #: a row that honestly spans more licences lists each further one with the words it asks for: (licence, wording).
    #: A dataset under the row is under `licence` or one of these (the registry test guards it)
    also: Tuple[Tuple[str, Optional[str]], ...] = ()
    #: the heading the row stands under, when it is not its publishers' names (a row that holds many publishers)
    group: Optional[str] = None

    @property
    def publisher_text(self) -> str:
        return "; ".join(PUBLISHERS[p].display + (f" ({q})" if q else "") for p, q in self.publisher)

    @property
    def heading(self) -> str:
        """(T1380) the plain publisher name the Sources page groups this row under (no "©", no citation, no qualifier)"""
        return self.group or " and ".join(PUBLISHERS[p].heading for p, _ in self.publisher)

    @property
    def licences(self) -> Tuple[str, ...]:
        return (self.licence, *(lic for lic, _ in self.also))


_OGL_BC_WORDS = LICENCES["OGL-BC"].attribution
#: (T1332) the water facts' credits: the licence's words, then the dataset
_OGL_BC_CREDIT = _OGL_BC_WORDS.rstrip(".")
_OGL_CA_WORDS = LICENCES["OGL-Canada-2.0"].attribution
_CATALOGUE = "https://catalogue.data.gov.bc.ca"
#: the forecasts' REQUIRED VERBATIM line (confirmed with the River Forecast Centre): wherever a forecast appears
FORECAST_WORDS = ("Forecast data provided by the BC River Forecast Centre, Province of British Columbia, and used under "
                  "the Province's copyright terms (https://www2.gov.bc.ca/gov/content/home/copyright). Users should use "
                  "the information on this website with caution and at their own risk.")

_P1 = (("province", None),)
_C = (
    Credit("synopsis", "Freshwater Fishing Regulations Synopsis", _P1, "BC-Copyright",
           "© Province of British Columbia. This app is not the official version and is not endorsed by the Province.",
           "https://www2.gov.bc.ca/gov/content/sports-culture/recreation/fishing-hunting/fishing/fishing-regulations"),
    # (T1942, owner 2026-12-24, q-words-100: "It also gets a row on the Sources page.")
    Credit("bclaw", "B.C. fishing law, Schedule A", _P1, "Kings-Printer-BC", LICENCES["Kings-Printer-BC"].attribution,
           "https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/125_90"),
    Credit("inseason", "In-season regulation changes", _P1, "BC-Copyright", None,
           "https://www2.gov.bc.ca/gov/content/sports-culture/recreation/fishing-hunting/fishing/fishing-regulations"
           "#In-Season-changes"),
    Credit("dfo", "Freshwater salmon sport fishing regulations", (("dfo", "DFO"),), "Canada-Terms",
           "Reproduced from Fisheries and Oceans Canada. This is not an official version, and it was not made in "
           "affiliation with, or with the endorsement of, the Government of Canada.",
           "https://www.pac.dfo-mpo.gc.ca/fm-gp/rec/index-eng.html",
           also=(("OGL-Canada-2.0", _OGL_CA_WORDS),)),          # the tidal boundary, built from DFO's area pages
    Credit("fwa", "Freshwater Atlas", _P1, "OGL-BC", _OGL_BC_WORDS,
           "https://www2.gov.bc.ca/gov/content/data/geographic-data-services/topographic-data/freshwater"),
    Credit("gnis", "BC Geographical Names", _P1, "OGL-BC", _OGL_BC_WORDS, "https://apps.gov.bc.ca/pub/bcgnws/"),
    Credit("osm", "OpenStreetMap", (("osm", None),), "ODbL-1.0", "© OpenStreetMap contributors", OSM_COPYRIGHT,
           note="Offered under the ODbL in the app's public repository."),
    Credit("osmland", "No-access land and treaty land (OpenStreetMap)", (("osm", None),), "ODbL-1.0",
           "© OpenStreetMap contributors", OSM_COPYRIGHT),
    Credit("protomaps", "Protomaps basemap", (("protomaps", None),), "ODbL-1.0", "© Protomaps", "https://protomaps.com"),
    Credit("abbotsford", "City of Abbotsford stream layer", (("abbotsford", None),), "OGL-Abbotsford",
           LICENCES["OGL-Abbotsford"].attribution, "https://opendata-abbotsford.hub.arcgis.com"),
    Credit("burnaby", "City of Burnaby waterways layer", (("burnaby", None),), "OGL-Burnaby",
           LICENCES["OGL-Burnaby"].attribution, "https://data.burnaby.ca"),
    Credit("portmoody", "City of Port Moody stream layer (ESA streams)", (("port_moody", None),), "OGL-PortMoody",
           LICENCES["OGL-PortMoody"].attribution, "https://www.portmoody.ca/city-government/open-data-portal/"),
    Credit("squamish", "District of Squamish watercourse layer", (("squamish", None),), "OGL-Squamish",
           LICENCES["OGL-Squamish"].attribution, "https://data.squamish.ca"),
    # (T1723) four nature areas' outlines, in `data/curated/waters/added_areas.geojson`
    Credit("chilliwack", "City of Chilliwack nature areas", (("chilliwack", None),), "OGL-Chilliwack",
           LICENCES["OGL-Chilliwack"].attribution, "https://www.chilliwack.com/opendata"),
    # (owner 2026-11-30) NEW: the elevation the city layers' streams are oriented by (added_streams/dem.py)
    Credit("terrain", "Terrain Tiles (elevation)", (("mapzen", None),), "Terrain-Tiles",
           LICENCES["Terrain-Tiles"].attribution, "https://registry.opendata.aws/terrain-tiles/"),
    Credit("access", "Parks, ecological reserves and land title", _P1, "OGL-BC", _OGL_BC_WORDS, _CATALOGUE,
           also=(("OGL-Canada-2.0", _OGL_CA_WORDS),)),          # the federal map of the reserves (T1647)
    # (T1722) the outlines of the National Wildlife Areas, in `data/curated/waters/wildlife_areas.geojson`
    Credit("wildlife_areas", "National Wildlife Areas", (("eccc", None),), "OGL-Canada-2.0", _OGL_CA_WORDS,
           "https://maps-cartes.ec.gc.ca/arcgis/rest/services/CWS_SCF/CPCAD/MapServer/0"),
    Credit("obstacles", "Fish obstacles: FISS, WRIS dams, PSCIS crossings", _P1, "OGL-BC", _OGL_BC_WORDS, _CATALOGUE),
    Credit("fishobs", "Known BC Fish Observations and BC Fish Distributions", _P1, "OGL-BC",
           f"{_OGL_BC_CREDIT}: Known BC Fish Observations and BC Fish Distributions", _CATALOGUE),
    Credit("lakesurveys", "Lake Inventory Surveys (FISS)", _P1, "OGL-BC",
           f"{_OGL_BC_CREDIT}: Lake Inventory Surveys (FISS)", _CATALOGUE),
    Credit("recsites", "Recreation Sites and Trails BC", _P1, "OGL-BC", f"{_OGL_BC_CREDIT}: Recreation Sites and Trails BC",
           _CATALOGUE),
    Credit("bcparks", "BC Parks", _P1, "OGL-BC", f"{_OGL_BC_CREDIT}: BC Parks", "https://bcparks.api.gov.bc.ca"),
    Credit("fwaobstructions", "Freshwater Atlas Obstructions", _P1, "OGL-BC",
           f"{_OGL_BC_CREDIT}: Freshwater Atlas Obstructions", _CATALOGUE),
    Credit("habitataccess", "Freshwater fish habitat accessibility model", _P1, "OGL-BC",
           f"{_OGL_BC_CREDIT}: Freshwater fish habitat accessibility model (Province of B.C.)", _CATALOGUE),
    Credit("thermalscapes", "Stream thermalscapes", (("weller", None),), "CC0-1.0",
           "Stream thermalscapes: Weller, J.D. et al. (2023), CC0, Zenodo 10.5281/zenodo.8048298",
           "https://doi.org/10.5281/zenodo.8048298"),
    Credit("cabd", "Canadian Aquatic Barriers Database", (("cwf", None),), "CC-BY-NC-SA-4.0",
           "Canadian Aquatic Barriers Database, Canadian Wildlife Federation (CC BY-NC-SA 4.0)",
           "https://aquaticbarriers.ca"),
    Credit("stocking", "Fish stocking records", (("ffsbc", "GoFishBC"),), "FFSBC-Copyright",
           "Stocking records: GoFishBC (Freshwater Fisheries Society of BC)", "https://www.gofishbc.com/stocked-fish/"),
    # (owner 2026-11-30: "change the vector charts from written permission to access only is acceptable risk and we
    # assume under similar ogl bc data catalogue") every depth source is OGL-BC; the app's permission record is gone (3b)
    Credit("depth", "Lake depth maps (vector)", _P1, "OGL-BC", _OGL_BC_WORDS, _CATALOGUE),
    # (T1796) names and positions only, no words or photos
    Credit("river_places", "River place names", (("bcfj", None),), "BCFJ-Copyright", "Some river place names from BC Fishing Journal",
           "https://www.bcfishingjournal.com/"),
    # (T2172) the dates come from the sightings, which river an insect lives in from the surveys, how warm a spring is from the stations
    Credit("hatches", "Insect hatches", (("gbif", "sightings, with iNaturalist's"), ("eccc", "CABIN stream surveys"), ("noaa", "air temperatures")),
           "CC-BY-NC-4.0", "Insect sightings: GBIF.org and iNaturalist (CC BY-NC 4.0 and freer). CABIN: " + _OGL_CA_WORDS, "https://www.gbif.org",
           also=(("OGL-Canada-2.0", _OGL_CA_WORDS), ("PD-USGov", None))),
    Credit("hydat", "Hydrometric data (HYDAT and real-time)", (("eccc", None),), "OGL-Canada-2.0", _OGL_CA_WORDS,
           "https://wateroffice.ec.gc.ca",
           # (T2192) the live readings come from the weather service's data server, which has its own licence
           also=(("ECCC-Data", LICENCES["ECCC-Data"].attribution),)),
    Credit("forecast", "River forecasts (CLEVER, COFFEE, ELF)", (("rfc", None),), "BC-Copyright", FORECAST_WORDS,
           "https://www2.gov.bc.ca/gov/content/environment/air-land-water/water/drought-flooding-dikes-dams/"
           "river-forecast-centre",
           # (T347) the Centre issues on working days: said where the sources are explained
           note="River forecasts are updated on weekdays."),
    # (T2190) what our own river forecast (RIFFLE, `pipeline/gauges/riffle/`) and clarity (SILT, `pipeline/gauges/silt/`) read and learned from
    Credit("own_models", "Weather, water samples, satellite pictures and ground maps",
           tuple((p, None) for p in ("ecmwf", "isric", "caravan_qual", "eccc", "province", "nrcan", "noaa", "nasa", "usgs", "copernicus")), "CC-BY-4.0",
           "This service is based on data and products of the European Centre for Medium-Range Weather Forecasts (ECMWF). "
           "Source www.ecmwf.int. ECMWF does not accept any liability whatsoever for any error or omission in the data, their "
           "availability, or for any loss or damage arising from their use. "
           "SoilGrids 2.0, ISRIC. Caravan-Qual, doi 10.5281/zenodo.21337532.", None, group="Our river forecast and clarity",
           also=tuple((lic, LICENCES[lic].attribution) for lic in
                      ("ECCC-Data", "OGL-BC", "OGL-Canada-2.0", "US-Open-Data", "Copernicus-Sentinel", "Copernicus-DEM"))),
    Credit("runs", "Salmon run timing", (("psf", "Pacific Salmon Explorer"), ("dfo", "NuSEDS")), "PSF-Copyright",
           "Run timing from the Pacific Salmon Explorer, Pacific Salmon Foundation (Salmon Watersheds Program). NuSEDS: " + _OGL_CA_WORDS,
           "https://www.salmonexplorer.ca",
           also=(("OGL-Canada-2.0", _OGL_CA_WORDS),)),          # NuSEDS
    Credit("weather", "Weather", (("open_meteo", None),), "CC-BY-4.0", "Weather data by Open-Meteo.com",
           "https://open-meteo.com"),
    Credit("imagery", "Satellite imagery", (("esri", None),), "Esri-Terms",
           "Powered by Esri · Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community",
           "https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9"),
    # (T1411, owner on build 51: "why does the satellite on mapbox build still say powered by esri?") a Mapbox phone
    # build's satellite: the app lists ONE imagery row, the provider in use's (core `imagery.ts` `IMAGERY.credit`).
    # The words are the tileset's own attribution (api.mapbox.com/v4/mapbox.satellite.json, read 2026-12-04) and what
    # Mapbox's attribution guide asks of a mobile map: "© Mapbox, © OpenStreetMap and Improve this map", plus "© Maxar"
    # on a Satellite style (docs.mapbox.com/help/dive-deeper/attribution, read 2026-12-04)
    Credit("imagery_mapbox", "Satellite imagery", (("mapbox", None),), "Mapbox-Terms",
           "© Mapbox © OpenStreetMap © Maxar · Improve this map", "https://www.mapbox.com/about/maps"),
    Credit("icons", "Lucide icons", (("lucide", None),), "ISC", None, "https://lucide.dev"),
    Credit("access_icons", "Map mark icons (Font Awesome Free)", (("fontawesome", None),), "CC-BY-4.0",
           "Icons: Font Awesome Free by Fonticons, Inc. (CC BY 4.0)", "https://fontawesome.com"),
    Credit("switch_fish", "Game fish and Salmon switch pictures", (("usfws", None),), "PD-USGov",
           "Rainbow trout: Duane Raver / USFWS. Sockeye salmon: Timothy Knepp / USFWS. Public domain.",
           "https://commons.wikimedia.org/wiki/File:Oncorhynchus_mykiss_mid_res_150dpi.jpg"),
)
CREDITS = {c.k: c for c in _C}

# ---------------------------------------------------------------------------------------------------------------------
# NOTICE: its sections, in order (the generated file's numbering), and the ODbL list (data/LICENSE-ODbL.md)
# ---------------------------------------------------------------------------------------------------------------------


@dataclass(frozen=True)
class NoticeSection:
    id: str
    #: the heading, after its number
    title: str
    #: the indented lines under the heading, as printed (a line is indented three spaces by the emitter)
    body: str
    #: the licences of what it lists: a dataset in it is under one of these (the registry test guards it)
    licences: Tuple[str, ...] = ()


def _lic(i: str) -> str:
    return f"Licence: {LICENCES[i].url}"


def _words(i: str) -> str:
    return f'Attribution: "{LICENCES[i].attribution}"'


_OSM = PUBLISHERS["osm"].display
NOTICE_SECTIONS: Tuple[NoticeSection, ...] = (
    NoticeSection("osm", "OpenStreetMap-derived data -- ODbL 1.0", f"""\
What: names, places, waters, access land and cut points taken from OpenStreetMap.
Where: the files and entries listed in data/LICENSE-ODbL.md (each carries a "_licence" record, in the file or
       in its <stem>.source.json), e.g. data/source/osm/places.json, data/source/osm/,
       data/curated/waters/found_names.json, added_lakes.geojson, added_streams.json, cuts.json,
       data/source/osm/streams.geojson.
Licence: Open Database License 1.0, {ODBL_URL} ; see data/LICENSE-ODbL.md.
Attribution: {_OSM}, {OSM_COPYRIGHT} .
Note: only the listed files and entries are under the ODbL; share-alike applies to derived databases.""", ("ODbL-1.0",)),
    NoticeSection("protomaps", "Protomaps / OpenStreetMap basemap", f"""\
What: the basemap tiles (protomaps/basemap.pmtiles, a Protomaps build of OpenStreetMap; the file is gitignored, not committed)
      and the style that draws them.
Licence: ODbL 1.0 for the OSM data ({ODBL_URL}); see https://docs.protomaps.com/ for the Protomaps terms.
Attribution: {_OSM}, {PUBLISHERS["protomaps"].display}.""", ("ODbL-1.0",)),
    NoticeSection("bc", f"Province of British Columbia -- {LICENCES['OGL-BC'].name}", f"""\
What: Freshwater Atlas (streams, lakes, wetlands, watersheds), GNIS names, bathymetry survey sheets, map PDFs and
      contour depths, wildlife management units and regions, provincial and national parks, ecological reserves,
      wildlife management areas, historic sites, Pacific Fishery Management Areas (as GeoBC publishes them),
      ParcelMap BC parcels, fish obstacles (FISS, WRIS dams, PSCIS).
Where: data/source/fwa/, bc/ and parcelmap/ (one file per dataset, each with its licence record in the
       <stem>.source.json beside it), data/curated/ and data/generated/ (derived), and the
       app bundle and tiles built from them.
{_lic("OGL-BC")}
{_words("OGL-BC")}
Note: the national-park, historic-site, PFMA and survey-sheet layers say "Access Only" on their records; the
      Province told the owner they are under the OGL-BC (2026-11-30). The lake depth vector charts (the 2001
      vector files, data/source/bc/bathymetry_vectors/, gitignored; their sha256 list bathymetry_vectors.sha256.json)
      and the digitised lake depth slices (lake_depth_slices, data/source/bc/lake_depth_slices.gpkg, the same
      catalogue record) are an Access Only record too, credited as OGL-BC on the same accepted risk (owner
      2026-11-30).""", ("OGL-BC",)),
    NoticeSection("canada", f"Government of Canada -- {LICENCES['OGL-Canada-2.0'].name}", f"""\
What: ECCC hydrometric stations and HYDAT (data/source/eccc/hydrometric_stations.json, hydat.release; the sqlite
      file is gitignored), DFO tidal-area pages (data/source/dfo/tidal_area_pages/, saved web pages dated 2026-10-28)
      and the tidal boundary built from them (data/source/dfo/), DFO's NuSEDS run-timing counts, ECCC's National
      Wildlife Area outlines (Canadian Protected and Conserved Areas Database, in data/curated/waters/), and the
      Indian reserve boundaries of the Canada Lands (data/source/nrcan/indian_reserves.gpkg, from the B.C. Data
      Catalogue).
{_lic("OGL-Canada-2.0")}
{_words("OGL-Canada-2.0")}
Note: DFO's salmon regulation pages are not under this licence: see "Fisheries and Oceans Canada -- salmon
      regulation pages" below.""", ("OGL-Canada-2.0",)),
    NoticeSection("eccc_data", "Environment and Climate Change Canada -- live gauge readings", f"""\
What: hourly readings of the river gauges, fetched at run time from dd.weather.gc.ca; nothing is committed.
Licence: {LICENCES["ECCC-Data"].name},
         {LICENCES["ECCC-Data"].url}
Attribution: "{LICENCES["ECCC-Data"].attribution}\"""", ("ECCC-Data",)),
    NoticeSection("cities", "City open-data licences (stream layers and local names)", f"""\
Where: data/source/abbotsford/, burnaby/, port_moody/ and squamish/ (one .geojson each) and data derived from them under data/curated/waters/.
- City of Abbotsford: {LICENCES["OGL-Abbotsford"].name},
  {LICENCES["OGL-Abbotsford"].url}
  {_words("OGL-Abbotsford")}
- City of Burnaby: {LICENCES["OGL-Burnaby"].name},
  {LICENCES["OGL-Burnaby"].url}
  {_words("OGL-Burnaby")}
- City of Port Moody: {LICENCES["OGL-PortMoody"].name},
  {LICENCES["OGL-PortMoody"].url}
  {_words("OGL-PortMoody")}
- District of Squamish: {LICENCES["OGL-Squamish"].name},
  {LICENCES["OGL-Squamish"].url}
  {_words("OGL-Squamish")}
- City of Chilliwack (four nature areas' outlines, in data/curated/waters/added_areas.geojson): {LICENCES["OGL-Chilliwack"].name},
  {LICENCES["OGL-Chilliwack"].url}
  {_words("OGL-Chilliwack")}""", ("OGL-Abbotsford", "OGL-Burnaby", "OGL-PortMoody", "OGL-Squamish", "OGL-Chilliwack")),
    NoticeSection("psf", "Pacific Salmon Foundation -- run-timing data (no open licence)", """\
What: Salmon Explorer run-timing pages and the curves derived from them.
Where: data/source/psf/run_timing/ (timing.json, the parsed curves, and fetched.json; the saved pages
       are not in git), data/curated/runtiming/.
Terms: (c) Pacific Salmon Foundation, all rights reserved by default; no reuse grant is published. See T162.
Attribution: "Pacific Salmon Foundation (Salmon Watersheds Program)", from the Pacific Salmon Explorer, shown in the app.""", ("PSF-Copyright",)),
    NoticeSection("ffsbc", "Freshwater Fisheries Society of BC -- GoFishBC stocking records (no open licence)", """\
What: the fish stocking records since 2020 that www.gofishbc.com shows, read by the feeds worker (not committed), and
      GoFishBC's lake numbers, names and towns in data/curated/stocking/matches.json.
Terms: (c) Freshwater Fisheries Society of BC, all rights reserved by default; no reuse grant is published. See T200.
Attribution: "Stocking records: GoFishBC (Freshwater Fisheries Society of BC)", shown in the app.""", ("FFSBC-Copyright",)),
    NoticeSection("bcfj", "BC Fishing Journal -- names of river places (no open licence)", """\
What: the names and positions of river places in the river guides of www.bcfishingjournal.com, read 2026-12-31: the
      entries under `bcfj` in app/packages/map/src/river-places.json. No words or photos.
Terms: (c) BC Fishing Journal (https://www.bcfishingjournal.com/), all rights reserved by default; no licence or reuse terms are published.
Attribution: "Some river place names from BC Fishing Journal", shown in the app.""", ("BCFJ-Copyright",)),
    NoticeSection("hatches", "Insect hatch dates -- sightings, stream surveys and air temperatures", f"""\
What: app/packages/core/src/hatches.ts and hatches.json. How they were made: tickets/T2172-files/hatch-data.md.
      Dates: 12,244 dated sightings of adult insects read from GBIF.org and iNaturalist, 2026-12-31 and 2027-01-01. Only the dates worked
      out from them are here; no record, name or photo. Each record has its own licence: CC0, CC BY or CC BY-NC.
      Surveys: Canadian Aquatic Biomonitoring Network (CABIN), Environment and Climate Change Canada, open.canada.ca data set
      13564ca4-e330-40a5-9521-bfb1be767147. Air: NOAA's Global Historical Climatology Network, monthly.
Terms: {LICENCES["CC-BY-NC-4.0"].url} (the strictest of the sightings); {OGL_CA_URL} (the surveys);
       public domain, {LICENCES["PD-USGov"].url} (the air).
Attribution: credited in the app (More > Sources and licences).""", ("CC-BY-NC-4.0", "OGL-Canada-2.0", "PD-USGov")),
    NoticeSection("synopsis", "BC Freshwater Fishing Regulations Synopsis (PDF copy)", f"""\
What: data/source/bc_copyright/fishing_synopsis.pdf, a copy of the Province's published synopsis (the regulations text is
      parsed into data/curated/regulations/); data/source/bc_copyright/fishing_synopsis.2026-08.pdf, gov.bc.ca's copy as served
      2026-11-27 (its revision of 2026-08-25; fetch record beside it).
Terms: Crown copyright, Province of British Columbia ({BC_COPYRIGHT}).
       No licence was found for the PDF itself. UNRESOLVED: it is NOT known to be under the OGL-BC; do not assume
       it is. The copy is the gov.bc.ca file as served 2026-12-22 (its revision of 2026-12-02).""", ("BC-Copyright",)),
    NoticeSection("bc_laws", "B.C. Laws -- King's Printer Licence", f"""\
What: the list of classified waters of B.C. Reg. 125/90 (Angling and Scientific Collection Regulation), Schedule A.
Where: data/curated/regulations/classified_waters_law.json, with the date it is current to.
Licence: King's Printer Licence -- British Columbia, {KINGS_PRINTER_URL}
Statement (required verbatim):
      "{LICENCES["Kings-Printer-BC"].attribution}\"""", ("Kings-Printer-BC",)),
    NoticeSection("lucide", "Lucide icons -- ISC licence", f"""\
What: 18 icon paths copied into app/packages/ui-native/src/icons.tsx.
Where: app/LICENSES/lucide.txt (lucide-static v0.460.0).
Licence: ISC, {LICENCES["ISC"].url}
Attribution: credited in the app (More > Sources and licences).""", ("ISC",)),
    NoticeSection("fontawesome", "Font Awesome Free icons -- CC BY 4.0", f"""\
What: 3 icon paths (sailboat, campground, anchor: the map's boat launch, campground, dock and marina marks) copied into
      app/packages/map/src/access-icons.ts and drawn as the map's generated images.
Where: app/LICENSES/fontawesome.txt (Font Awesome Free v7, solid).
Licence: CC BY 4.0 ({LICENCES["CC-BY-4.0"].url}), attribution to Fonticons, Inc. (https://fontawesome.com).
Attribution: credited in the app (More > Sources and licences).""", ("CC-BY-4.0",)),
    NoticeSection("switch_fish", "Painted fish on the map switch -- public domain", f"""\
What: two paintings, cut out and shrunk, in app/packages/ui-native/src/switch-fish/ (cut from the originals beside them
      by app/tools/switch_fish_cut.py, and printed into switch-fish.generated.ts by app/tools/build-switch-fish.mjs): the rainbow trout on "Game fish" and the sockeye salmon
      on "Salmon" of the map's switch.
Where: rainbow trout, Duane Raver / USFWS (FWS record WVDR-54-Raver, "Rights: (public domain)"; as quoted on
       https://commons.wikimedia.org/wiki/File:Oncorhynchus_mykiss_mid_res_150dpi.jpg); sockeye salmon, Timothy Knepp /
       USFWS, 2001 (FWS National Digital Library item 5394, via https://commons.wikimedia.org/wiki/File:Oncorhynchus_nerka.jpg).
Licence: public domain, works of the United States federal government ({LICENCES["PD-USGov"].url}). The sockeye is
         turned to face left like the trout.
Attribution: credited in the app (More > Sources and licences).""", ("PD-USGov",)),
    NoticeSection("esri", "Esri World Imagery (satellite basemap)", f"""\
What: tiles loaded at run time while satellite is on; nothing is committed.
Terms: Esri master agreement, {LICENCES["Esri-Terms"].url} ; credit shown on
       the map.""", ("Esri-Terms",)),
    NoticeSection("mapbox", "Mapbox Satellite (satellite basemap on the phone apps)", f"""\
What: tiles loaded at run time by the Mapbox Maps SDK while satellite is on, and kept on the phone for the
      areas saved offline; nothing is committed.
Terms: Mapbox terms of service, {LICENCES["Mapbox-Terms"].url} ; credit shown on
       the map.""", ("Mapbox-Terms",)),
    NoticeSection("open_meteo", "Open-Meteo (weather)", f"""\
What: forecast data fetched at run time; nothing is committed.
Licence: CC BY 4.0 ({LICENCES["CC-BY-4.0"].url}), https://open-meteo.com/en/license ; credit shown in the app.""", ("CC-BY-4.0",)),
    NoticeSection("own_models", "Weather, ground and river data behind our own river forecast and clarity", f"""\
What: read by a GitHub job (pipeline/gauges/riffle/, pipeline/gauges/silt/) or learned from before; nothing is committed. All of it was changed:
      the app shows only what our own models made of it. No publisher named here endorses them.
- Environment and Climate Change Canada, weather forecasts and rain analysis, Data Services End-use Licence:
  {LICENCES["ECCC-Data"].url}
  Attribution: "{LICENCES["ECCC-Data"].attribution}"
- Province of British Columbia (lab samples, terrain, soil and rock maps, fires): OGL-BC,
  {LICENCES["OGL-BC"].url}
- Natural Resources Canada, surficial geology map: OGL-Canada,
  {LICENCES["OGL-Canada-2.0"].url}
- NOAA (GFS and GEFS), NASA (Daymet V4 R1, doi 10.3334/ORNLDAAC/2129; POWER Project) and U.S. Geological Survey: open United States government data
  ({LICENCES["PD-USGov"].url}); credit asked for.
- ECMWF (past forecasts, through WeatherBench 2), ISRIC (SoilGrids 2.0) and Caravan-Qual (doi 10.5281/zenodo.21337532): CC BY 4.0
  ({LICENCES["CC-BY-4.0"].url}). "{CREDITS["own_models"].wording}".
- Copernicus: "{LICENCES["Copernicus-Sentinel"].attribution}" ({LICENCES["Copernicus-Sentinel"].url}); heights
  {LICENCES["Copernicus-DEM"].attribution} ({LICENCES["Copernicus-DEM"].url}).""",
                  ("ECCC-Data", "OGL-BC", "OGL-Canada-2.0", "US-Open-Data", "CC-BY-4.0", "Copernicus-Sentinel", "Copernicus-DEM")),
    NoticeSection("code", "Third-party code", """\
- npm and pip dependencies are not vendored. Each is installed from its registry under its own licence
  (see package.json, app/pnpm-lock.yaml, requirements.txt); there is no committed copy to list."""),
    NoticeSection("fonts", "Fonts", """\
No font files are committed. The app uses system fonts; nothing to attribute."""),
    NoticeSection("water_facts", "Water facts sources (T1332; fetched by data/fetch_data.py, one file each under "
                  "data/source/, gitignored data)", f"""\
- Province of British Columbia, {LICENCES["OGL-BC"].name}, {OGL_BC_URL} (credit: "{_OGL_BC_CREDIT}: <dataset>"):
  Known BC Fish Observations and BC Fish Distributions; Lake Inventory Surveys (FISS); Recreation Sites and
  Trails BC (no operator or phone fields fetched); BC Parks (BC Parks API); Freshwater Atlas Obstructions;
  Freshwater fish habitat accessibility model (Province of B.C.).
- OpenStreetMap (slipways, marinas, piers, fishing platforms, campsites, waterfalls; Overpass snapshot,
  data/source/osm/access_points.json): ODbL 1.0 ({ODBL_URL}), see item 1. Attribution: {_OSM}.
- Stream thermalscapes: Weller, J.D. et al. (2023), CC0 1.0, Zenodo 10.5281/zenodo.8048298
  (data/source/weller/thermalscapes.gdb.zip; {LICENCES["CC0-1.0"].url}).
- Canadian Aquatic Barriers Database, Canadian Wildlife Federation (fishways, data/source/cwf/fishways.json):
  CC BY-NC-SA 4.0, {LICENCES["CC-BY-NC-SA-4.0"].url} . Used non-commercially (owner ruling
  2026-11-30). It ships as its own table (`fishways`) inside the release file `water-facts`, a collection of
  separately licensed tables (owner 2026-11-30: one file, as other mixed files): the licence applies to that table.""", ("OGL-BC", "ODbL-1.0", "CC0-1.0", "CC-BY-NC-SA-4.0")),
    NoticeSection("bc_copyright", "Province of British Columbia -- copyright terms (read live, not open-licensed)", f"""\
What: the in-season regulation changes (read from the Province's fishing regulations page by the feeds worker and
      shown on the waters they name) and the River Forecast Centre's forecasts (CLEVER, COFFEE, ELF).
Terms: {BC_COPYRIGHT} ; nothing is committed.
Attribution (the forecasts', required verbatim wherever a forecast appears):
      "{FORECAST_WORDS}\"""", ("BC-Copyright",)),
    NoticeSection("terrain", "AWS Terrain Tiles (Terrarium elevation)", f"""\
What: elevation tiles read at build time to orient the city layers' streams (pipeline/atlas/waters/added_streams/
      dem.py, cached under ~/.cache/terrarium); nothing is committed.
Terms: {LICENCES["Terrain-Tiles"].url}
Attribution: "{LICENCES["Terrain-Tiles"].attribution}\"""", ("Terrain-Tiles",)),
    NoticeSection("dfo_terms", "Fisheries and Oceans Canada -- salmon regulation pages (terms and conditions)", f"""\
What: DFO's freshwater salmon sport fishing regulation pages, read by the feeds worker (www.pac.dfo-mpo.gc.ca) and
      shown as the salmon limits, closures and the Salmon map colours; and the fishery notices the owner approved, quoted in
      data/curated/dfo_salmon/notices.json (notices.dfo-mpo.gc.ca). No page is committed.
Terms: {LICENCES["Canada-Terms"].name}, {LICENCES["Canada-Terms"].url}
Attribution: "{CREDITS["dfo"].wording}\"""", ("Canada-Terms",)),
)
NOTICE_SECTION = {s.id: s for s in NOTICE_SECTIONS}


@dataclass(frozen=True)
class OdbBuilt:
    """One row of data/LICENSE-ODbL.md's built (not committed) table."""
    #: the layer or file, and what it holds
    name: str
    #: what it ships as; None: the water-facts tables the `dataset` feeds, read from their schema by the emitter
    #: (`pipeline.atlas.water_facts.schema.TABLES`: a table of ODbL licence, or the rows of a source whose licence is)
    shipped: Optional[str]
    how: str
    #: the source dataset it is (a `DATASETS` key), when it is one
    dataset: Optional[str] = None


#: THE OSM-DERIVED DATA BUILT FROM A FETCHED FILE (not committed). A NEW OpenStreetMap-derived file is one row here (a
#: new water-facts table fed by an OSM dataset needs none: it is read from the schema), then
#: `python -m pipeline.tools.emit.notice`.
ODBL_BUILT: Tuple[OdbBuilt, ...] = (
    OdbBuilt("`restricted_access_areas` (restricted and permit-only land: Coquitlam and other municipal watersheds, DND "
             "land, private nature reserves, and the Malcolm Knapp Research Forest, pinned by its OSM element)",
             "tile layer `no_access`; bundle tables `access_area` / `section_access`",
             "Overpass + OSM Nominatim (`fetch_overpass_land_access`)", "restricted_access_areas"),
    OdbBuilt("`aboriginal_lands` (only its treaty and nation lands that are no reserve, picked by `osm_id` in "
             "area_closures.json; the reserves are federal data, T1647)", "tile layer `indigenous_land`; bundle "
             "`access_area` (tier `reserve`)", "Overpass (`fetch_overpass_aboriginal_lands`)", "aboriginal_lands"),
    OdbBuilt("`waterfalls`", "not shipped: read by the DFO salmon review suggestions only",
             "Overpass (`fetch_overpass_waterfalls`)", "waterfalls"),
    OdbBuilt("`osm/places.json` (above)", "bundle `place` table (search) and the `near` place-to-water table", "—",
             "osm_places"),
    OdbBuilt("`found_names.json`, `added_*` (above)", "names and shapes in the atlas tiles and the bundle", "—"),
    OdbBuilt("`data/source/osm/access_points.json` (T1332: public slipways, marinas, piers, fishing platforms, "
             "waterfalls)", None, "Overpass (`data/fetch_data.py --layers access_points`)", "access_points"),
)

# ---------------------------------------------------------------------------------------------------------------------
# Datasets
# ---------------------------------------------------------------------------------------------------------------------

FILE, LIVE, BUILD = "file", "live", "build"


@dataclass(frozen=True)
class Dataset:
    key: str
    #: FILE (under data/source), LIVE (a feed the worker or the app reads), BUILD (a build-only input outside it)
    kind: str
    #: FILE: its path in the T1333 layout, relative to the source root (a folder ends in "/"); LIVE / BUILD: the URL
    where: str
    licence: str
    publisher: str
    #: the CREDITS rows it is shown under (the first is its own credit)
    credits: Tuple[str, ...]
    #: the NOTICE section that lists it
    notice: str
    #: the manifest `sources` key, when the release dates it
    release_key: Optional[str] = None
    #: the dataset's own page (its `_licence` record's `source`)
    page: Optional[str] = None
    #: what in the file the licence record covers (its `applies_to`)
    covers: Optional[str] = None
    #: (owner 2026-11-30) what it puts in the app, in an angler's words: one phrase per `credits` row, composed into
    #: that row (`compose_shows`). Required.
    shows: Tuple[str, ...] = ()
    #: False: an input the app shows nothing of directly (an evidence page, a match table): its phrase says what it
    #: does, and no credit row repeats it
    in_app: bool = True
    #: the dataset's own name in a credit line that names it ("<the licence's words>: <title>"), where its row does
    #: not name it already (`credit_line`)
    title: Optional[str] = None

    @property
    def path(self) -> str:
        """FILE: where it is on disk, relative to the source root."""
        if self.kind != FILE:
            raise ValueError(f"{self.key} is a {self.kind}, not a file")
        return self.where.rstrip("/")


def _at(field: str) -> str:
    """A `curated.Source` field's path under the source root, as declared there (`At`): one name per file."""
    return next(m.name for m in _Fields.model_fields[field].metadata if isinstance(m, At))


_CAT = "https://catalogue.data.gov.bc.ca/dataset/"
_FWA_PAGE = "https://www2.gov.bc.ca/gov/content/data/geographic-data-services/topographic-data/freshwater"


def _bc(key: str, slug: str, credit: str, shows: str, notice: str = "bc", **kw) -> Dataset:
    """A Province layer of the layout (`bc/<key>.gpkg`, OGL-BC), its catalogue page `slug`."""
    return Dataset(key, FILE, _at(key), "OGL-BC", "province", (credit,), notice, page=_CAT + slug,
                   covers=f"the `{key}` layer", shows=(shows,), **kw)


def _osm(key: str, where: str, credit: str, covers: str, shows: str, notice: str = "osm", **kw) -> Dataset:
    return Dataset(key, FILE, where, "ODbL-1.0", "osm", (credit,), notice, page=OSM_COPYRIGHT, covers=covers,
                   shows=(shows,), **kw)


_D = (
    # ---- the regulations ----
    Dataset("synopsis", FILE, _at("synopsis_pdf"), "BC-Copyright", "province", ("synopsis",),
            "synopsis", release_key="synopsis", page="https://www2.gov.bc.ca/gov/content/sports-culture/recreation/"
            "fishing-hunting/fishing/fishing-regulations", covers="the whole book",
            shows=("the rules the app shows, and a copy of the printed book",)),
    Dataset("synopsis_2026_08", FILE, _at("synopsis_pdf_2026_08"), "BC-Copyright", "province",
            ("synopsis",), "synopsis", page="https://www2.gov.bc.ca/gov/content/sports-culture/recreation/"
            "fishing-hunting/fishing/fishing-regulations", covers="the whole book (revision of 2026-08-25)",
            in_app=False,
            shows=("the book's 2026-08 revision, kept for the extraction checks",)),
    # (T1942) copied from the law's page into `data/curated/regulations/classified_waters_law.json`, with its date
    Dataset("classified_waters_law", BUILD, "https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/125_90",
            "Kings-Printer-BC", "province", ("bclaw",), "bc_laws",
            shows=("B.C.'s own list of classified waters, checked against the printed book",)),
    Dataset("inseason_notices", LIVE, "https://www2.gov.bc.ca/gov/content/sports-culture/recreation/fishing-hunting/"
            "fishing/fishing-regulations", "BC-Copyright", "province", ("inseason",), "bc_copyright",
            shows=("notices on the waters they name, in the Province's words",)),
    Dataset("dfo_salmon_pages", LIVE, "https://www.pac.dfo-mpo.gc.ca/fm-gp/rec/fresh-douce/", "Canada-Terms", "dfo",
            ("dfo",), "dfo_terms", release_key="dfo", shows=("salmon limits and closures, and the Salmon map colours",)),
    Dataset("dfo_tidal_areas", FILE, _at("tidal_area_pages"), "OGL-Canada-2.0", "dfo", ("dfo",), "canada",
            page="https://www.pac.dfo-mpo.gc.ca/fm-gp/maps-cartes/areas-secteurs/index-eng.html",
            covers="every saved page", in_app=False,
            shows=("DFO's tidal-area descriptions the tidal boundary was read from",)),
    Dataset("tidal_boundary", FILE, _at("tidal_boundary"), "OGL-Canada-2.0", "dfo", ("dfo",), "canada",
            page="https://www.pac.dfo-mpo.gc.ca/fm-gp/maps-cartes/areas-secteurs/index-eng.html",
            covers="the `tidal_boundary` layer (built from DFO's pages, data/build_tidal_boundary.py)",
            shows=("where fresh water ends and tidal water begins",)),
    # ---- the water and the map ----
    Dataset("fwa", FILE, _at("fwa"), "OGL-BC", "province", ("fwa", "gnis"), "bc", release_key="fwa",
            page=_FWA_PAGE, covers="every layer: the Freshwater Atlas (streams, lakes, wetlands, manmade waterbodies, "
            "named watersheds, watershed groups)", title="Freshwater Atlas",
            shows=("every stream, lake and wetland, and their names", "official water names")),
    Dataset("fwa_coast", FILE, _at("fwa_coast"), "OGL-BC", "province", ("fwa",), "bc", page=_FWA_PAGE,
            covers="every layer: the Freshwater Atlas river polygons and assessment watersheds", in_app=False,
            shows=("where a creek crosses the coast, for the tidal cut",)),
    _bc("wildlife_management_units", "wildlife-management-units", "fwa",
        "the regions and management units"),
    _bc("fishery_management_areas", "dfo-statistical-areas-boundaries", "fwa",
        "which waters are in each salmon fishery area"),
    Dataset("basemap", FILE, _at("basemap"), "ODbL-1.0", "protomaps", ("protomaps", "osm"), "protomaps",
            release_key="basemap", page="https://protomaps.com", covers="the basemap tiles",
            shows=("the basemap's tiles and style", "roads, towns and land on the basemap")),
    _osm("osm_places", _at("osm_places"), "osm", "every entry in `places` (name, alt names, place kind, population, "
         "position); `rank` is this repo's own ordering", "town names in search"),
    _osm("osm_streams", _at("osm_streams"), "osm", "every feature (geometry and name): stream lines taken from "
         "OpenStreetMap", "two side channels (Northrop Channel, Ruskin Channel)"),
    _osm("restricted_access_areas", _at("restricted_access_areas"), "osmland", "the `restricted_access_areas` layer",
         "land you may not enter, or may enter only with a permit (such as city watersheds and military land)"),
    _osm("aboriginal_lands", _at("aboriginal_lands"), "osmland", "the `aboriginal_lands` layer",
         "treaty land and other Indigenous land"),
    _osm("waterfalls", _at("waterfalls"), "osm", "the `waterfalls` layer",
         "named falls the DFO salmon review suggestions read", in_app=False),
    Dataset("abbotsford_streams", FILE, _at("abbotsford_streams"), "OGL-Abbotsford", "abbotsford", ("abbotsford",),
            "cities", page="https://opendata-abbotsford.hub.arcgis.com", covers="every feature",
            shows=("streams the Atlas does not have, and their local names (Abbotsford)",)),
    Dataset("burnaby_waterways", FILE, _at("burnaby_waterways"), "OGL-Burnaby", "burnaby", ("burnaby",), "cities",
            page="https://data.burnaby.ca", covers="every feature",
            shows=("streams the Atlas does not have, and their local names (Burnaby)",)),
    Dataset("port_moody_streams", FILE, _at("port_moody_streams"), "OGL-PortMoody", "port_moody", ("portmoody",),
            "cities", page="https://www.portmoody.ca/city-government/open-data-portal/", covers="every feature",
            shows=("streams the Atlas does not have, and their local names (Port Moody)",)),
    Dataset("squamish_watercourses", FILE, _at("squamish_watercourses"), "OGL-Squamish", "squamish", ("squamish",),
            "cities", page="https://data.squamish.ca", covers="every feature",
            shows=("streams the Atlas does not have, and their local names (Squamish)",)),
    Dataset("terrain_tiles", BUILD, "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/", "Terrain-Tiles",
            "mapzen", ("terrain",), "terrain",
            shows=("which way the city streams flow (from the height of the ground)",)),
    _bc("provincial_parks", "bc-parks-ecological-reserves-and-protected-areas", "access",
        "provincial parks and ecological reserves", title="BC Parks"),
    _bc("national_parks", "national-parks-of-canada-within-british-columbia", "access", "national parks"),
    # (T1647, owner 2026-12-23 "federal") the federal map of the reserves (the Canada Lands Survey's boundaries), served by
    # the Province's catalogue, whose record says Open Government Licence – Canada: so its own folder, and not a `_bc` row
    Dataset("indian_reserves", FILE, _at("indian_reserves"), "OGL-Canada-2.0", "nrcan", ("access",), "canada",
            page=_CAT + "indian-reserves-administrative-boundaries", covers="the `indian_reserves` layer",
            shows=("Indian reserve land",)),
    _bc("historic_sites", "historic_places_public_view", "access", "historic sites"),
    _bc("wildlife_management_areas", "tantalis-wildlife-management-areas", "access", "wildlife management areas"),
    Dataset("parcels_by_owner_type", FILE, _at("parcels_by_owner_type"), "OGL-BC", "province", ("access",),
            "bc", page=_CAT + "parcelmap-bc-parcel-fabric", covers="the `parcels_by_owner_type` layer", title="ParcelMap BC",
            shows=("private land (ParcelMap BC)",)),
    _bc("fiss_obstacles", "provincial-obstacles-to-fish-passage", "obstacles", "falls", title="FISS Obstacles"),
    _bc("dams", "bc-dams", "obstacles", "dams", title="BC Dams (WRIS)"),
    _bc("pscis_crossings", "pscis-assessments", "obstacles", "culverts (the Fish obstacles layer)"),
    # ---- the fish and the lakes ----
    _bc("fish_observations", "known-bc-fish-observations-and-bc-fish-distributions", "fishobs",
        "which fish were seen in a water, and when", "water_facts"),
    # (T1414, owner 2026-12-04 "get these and pin them") a pinned file now: the records the curated list was built from
    Dataset("steelhead_observations", FILE, _at("steelhead_observations"), "OGL-BC", "province", ("fishobs",), "bc",
            page=_CAT + "known-bc-fish-observations-and-bc-fish-distributions",
            covers="every steelhead record of the file (SPECIES_CODE ST)", 
            in_app=False, shows=("the steelhead records the steelhead waters list is proposed from",)),
    _bc("lake_surveys", "lake-inventory-surveys", "lakesurveys",
        "a lake's depth, water clarity, shallow area and survey report", "water_facts"),
    Dataset("rec_sites", FILE, _at("rec_sites"), "OGL-BC", "province", ("recsites",), "water_facts",
            page=_CAT + "recreation-sites-subset-information-purposes-only",
            covers="the `rec_sites` layer (no operator or phone fields)",
            shows=("launches, roads, campsites and docks at a water, and recreation sites on the map",)),
    Dataset("parks_api", FILE, _at("parks_api"), "OGL-BC", "province", ("bcparks",), "water_facts",
            page=_CAT + "bc-parks-data-api-access", covers="every endpoint of the file",
            shows=("whether a park campground is at a water",)),
    _bc("fwa_obstructions", "freshwater-atlas-obstructions", "fwaobstructions", "falls, rapids and dams along a stream",
        "water_facts"),
    Dataset("habitat_access", FILE, _at("habitat_access"), "OGL-BC", "province", ("habitataccess",), "water_facts",
            page=_CAT + "freshwater-fish-habitat-accessibility-model-pacific-salmon-and-steelhead",
            covers="the `model_access` layer",
            shows=("how far up a stream salmon and steelhead can swim (a model)",)),
    _osm("access_points", _at("access_points"), "osm", "every element of the file", "boat launches, marinas and docks",
         notice="water_facts"),
    Dataset("thermalscapes", FILE, _at("thermalscapes"), "CC0-1.0", "weller", ("thermalscapes",),
            "water_facts", page="https://zenodo.org/records/8048298", covers="the whole file",
            shows=("a stream's August water temperature (a model)",)),
    Dataset("fishways", FILE, _at("fishways"), "CC-BY-NC-SA-4.0", "cwf", ("cabd",), "water_facts",
            page="https://cabd-web.azurewebsites.net", covers="every fishway of the file",
            shows=("fishways on a stream (the list is not complete)",)),
    Dataset("stocking", LIVE, "https://www.gofishbc.com/wp-json/ffsbc-stocking/v1/releases", "FFSBC-Copyright", "ffsbc",
            ("stocking",), "ffsbc", shows=("the fish stocked in a lake, and when",)),
    # (T1796) the named river places, copied by hand into app/packages/map/src/river-places.json (2026-12-31)
    Dataset("bcfj_river_places", BUILD, "https://www.bcfishingjournal.com/", "BCFJ-Copyright", "bcfj", ("river_places",), "bcfj",
            shows=("the names of pools, bars and runs on some rivers",)),
    # (T2172) read once by hand into app/packages/core/src/hatches.{ts,json} (2027-01-01)
    Dataset("hatch_sightings", BUILD, "https://www.gbif.org/occurrence/search", "CC-BY-NC-4.0", "gbif", ("hatches",), "hatches",
            shows=("when river and lake insects hatch",)),
    Dataset("cabin_surveys", BUILD, "https://open.canada.ca/data/en/dataset/13564ca4-e330-40a5-9521-bfb1be767147", "OGL-Canada-2.0", "eccc",
            ("hatches",), "hatches", shows=("which of them stream surveys found in a river",)),
    Dataset("ghcn_air", BUILD, "https://www.ncei.noaa.gov/products/land-based-station/global-historical-climatology-network-monthly", "PD-USGov", "noaa",
            ("hatches",), "hatches", shows=("how warm a river's spring is",)),
    Dataset("bc_gazetteer", BUILD, "https://catalogue.data.gov.bc.ca/dataset/bc-gazetteer", "OGL-BC", "province", ("gnis",), "bc",
            shows=("official names of canyons, rapids and falls",)),
    # ---- lake depth ----
    Dataset("bathymetry_vectors", FILE, _at("bathymetry_vectors"), "OGL-BC", "province", ("depth",),
            "bc", page=_CAT + "bathymetric-maps-of-surveyed-lakes", covers="every vector depth file",
            shows=("depth lines and their numbers, in metres",)),
    Dataset("bathymetry_maps", FILE, _at("bathymetry_maps"), "OGL-BC", "province", ("depth",), "bc",
            page=_CAT + "1427d389-cd21-4fe2-8ed9-282d9bdcb7e2", covers="the whole table",
            in_app=False, shows=("which survey chart belongs to which lake",)),
    Dataset("bathymetry_sheets", FILE, _at("bathymetry_sheets"), "OGL-BC", "province", ("depth",), "bc",
            page=_CAT + "bathymetric-maps", covers="every sheet", in_app=False,
            shows=("which survey charts were digitised",)),
    _bc("bathymetry_sheet_footprints", "bathymetric-maps", "depth", "which lakes have a chart"),
    Dataset("bathymetry_pdfs", FILE, _at("bathymetry_pdfs"), "OGL-BC", "province", ("depth",), "bc",
            page=_CAT + "bathymetric-maps", covers="every survey map PDF", in_app=False,
            shows=("the survey chart PDFs the depth lines were checked against",)),
    # (T218, in T1296) the digitised depth slices, banded on the lakes no vector chart covers
    _bc("lake_depth_slices", "493fb840-1909-489e-91c8-1c9ce9ccee9c", "depth",
        "depths read from a lake's chart"),
    # ---- areas ----
    # (T1722) copied by hand into `data/curated/waters/wildlife_areas.geojson` (11 units), so no file of the source root
    Dataset("wildlife_areas", BUILD, "https://maps-cartes.ec.gc.ca/arcgis/rest/services/CWS_SCF/CPCAD/MapServer/0",
            "OGL-Canada-2.0", "eccc", ("wildlife_areas",), "canada", shows=("the outlines of National Wildlife Areas",)),
    # (T1723) copied by hand into `data/curated/waters/added_areas.geojson` (4 areas) from the Province's copy of the City's data
    Dataset("chilliwack_nature_areas", BUILD, _CAT + "local-and-regional-greenspaces", "OGL-Chilliwack", "chilliwack", ("chilliwack",),
            "cities", shows=("the outlines of four nature areas (Chilliwack)",)),
    # ---- conditions ----
    Dataset("hydrometric_realtime", LIVE, "https://dd.weather.gc.ca/today/hydrometric/", "ECCC-Data", "eccc",
            ("hydat",), "eccc_data", shows=("gauge readings",)),
    Dataset("hydat", FILE, _at("hydat"), "OGL-Canada-2.0", "eccc", ("hydat",), "canada", release_key="hydat",
            page="https://wateroffice.ec.gc.ca", covers="the whole archive",
            shows=("flow history",)),
    Dataset("hydrometric_stations", FILE, _at("hydrometric_stations"), "OGL-Canada-2.0", "eccc", ("hydat",),
            "canada", page="https://wateroffice.ec.gc.ca", covers="every station",
            shows=("the Conditions map",)),
    Dataset("station_waterbody_types", FILE, _at("station_waterbody_types"), "OGL-Canada-2.0", "eccc",
            ("hydat",), "canada", page="https://wateroffice.ec.gc.ca", covers="every station",
            in_app=False,
            shows=("each gauge's own water body type, which referees the gauge matching",)),
    Dataset("wateroffice_realtime", LIVE, "https://wateroffice.ec.gc.ca/services/real_time_data/", "OGL-Canada-2.0",
            "eccc", ("hydat",), "canada", shows=("water temperature at some gauges",)),
    Dataset("hydat_listing", LIVE, "https://collaboration.cmc.ec.gc.ca/cmc/hydrometrics/www/", "OGL-Canada-2.0",
            "eccc", ("hydat",), "canada", in_app=False, shows=("whether a newer HYDAT is out",)),
    Dataset("rfc_forecasts", LIVE, "https://bcrfc.env.gov.bc.ca/", "BC-Copyright", "rfc", ("forecast",),
            "bc_copyright", shows=("forecast flows on the Conditions view",)),
    Dataset("rfc_forecast_layers", LIVE, "https://services6.arcgis.com/ubm4tcTYICKBpist/arcgis/rest/services",
            "BC-Copyright", "rfc", ("forecast",), "bc_copyright", shows=("when each forecast was made",)),
    # ---- our own river forecast and clarity (T2174, T2177, T2190): read by their GitHub job, or learned from ----
    Dataset("eccc_weather", LIVE, "https://dd.weather.gc.ca", "ECCC-Data", "eccc", ("own_models",), "own_models",
            shows=("what our river forecast and river clarity learned from",)),
    Dataset("eccc_weather_1km", LIVE, "https://dd.alpha.weather.gc.ca", "ECCC-Data", "eccc", ("own_models",), "own_models", in_app=False,
            shows=("nothing yet: kept beside our river forecast for a later test",)),
    Dataset("eccc_rain", LIVE, "https://api.weather.gc.ca/collections/weather:rdpa:10km", "ECCC-Data", "eccc",
            ("own_models",), "own_models", in_app=False, shows=("the rain that fell, for our river forecast and clarity",)),
    Dataset("noaa_gfs", LIVE, "https://noaa-gfs-bdp-pds.s3.amazonaws.com", "US-Open-Data", "noaa", ("own_models",),
            "own_models", in_app=False, shows=("our river forecast and river clarity",)),
    Dataset("ecmwf_hres", BUILD, "https://storage.googleapis.com/weatherbench2/datasets/hres/", "CC-BY-4.0", "ecmwf",
            ("own_models",), "own_models", in_app=False, shows=("our river forecast and river clarity",)),
    *(Dataset(k, BUILD, where, licence, publisher, ("own_models",), "own_models", in_app=False, shows=(says,))
      for k, where, licence, publisher, says in (
        ("enmods", "https://catalogue.data.gov.bc.ca/dataset/bc-environmental-monitoring-data-system-results", "OGL-BC", "province",
         "river clarity"),
        ("bioterrain", "https://catalogue.data.gov.bc.ca/dataset/bioterrain-mapping-tbt-detailed-polygons-with-short-attribute-table-spatial-view",
         "OGL-BC", "province", "silt, slides and gullies, for river clarity"),
        ("soil_survey", "https://catalogue.data.gov.bc.ca/dataset/soil-survey-spatial-view", "OGL-BC", "province",
         "the ground, for river clarity"),
        ("bedrock", "https://catalogue.data.gov.bc.ca/dataset/bedrock-geology", "OGL-BC", "province", "rock types, for river clarity"),
        ("fire_perimeters", "https://catalogue.data.gov.bc.ca/dataset/bc-wildfire-fire-perimeters-historical", "OGL-BC", "province",
         "burned land, for river clarity"),
        ("fire_perimeters_now", "https://catalogue.data.gov.bc.ca/dataset/bc-wildfire-fire-perimeters-current", "OGL-BC", "province",
         "the last summer's burned land, for river clarity"),
        ("surficial_geology", "https://open.canada.ca/data/en/dataset/317ebf06-e053-b10f-6092-bfe0c1af8703", "OGL-Canada-2.0", "nrcan",
         "river clarity"),
        ("soilgrids", "https://docs.isric.org/globaldata/soilgrids/", "CC-BY-4.0", "isric", "river clarity"),
        ("caravan_qual", "https://zenodo.org/records/21337532", "CC-BY-4.0", "caravan_qual",
         "how muddy 7 rivers were, for river clarity"),
        ("sentinel2", "https://dataspace.copernicus.eu/explore-data/data-collections/sentinel-data/sentinel-2", "Copernicus-Sentinel", "copernicus",
         "river clarity"),
        ("copernicus_dem", "https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM",
         "Copernicus-DEM", "copernicus", "slope and height, for river clarity"),
        ("daymet", "https://daac.ornl.gov/cgi-bin/dsviewer.pl?ds_id=2129", "US-Open-Data", "nasa", "past rain, heat and snow"),
        ("nasa_power", "https://power.larc.nasa.gov", "US-Open-Data", "nasa", "past weather at the gauges"),
        ("noaa_gefs", "https://registry.opendata.aws/noaa-gefs-reforecast/", "US-Open-Data", "noaa", "weather forecasts of 2000 to 2015"),
        ("usgs_water", "https://waterservices.usgs.gov", "US-Open-Data", "usgs", "how muddy rivers get after rain"))),
    # ---- run timing ----
    Dataset("runtiming", FILE, _at("run_timing"), "PSF-Copyright", "psf", ("runs",), "psf",
            page="https://www.salmonexplorer.ca", covers="the run-timing curves parsed from the Salmon Explorer "
            "(its saved pages are not in git)", shows=("the Run timing map and lines",)),
    Dataset("nuseds", LIVE, "https://open.canada.ca/data/api/action/package_show?id=c48669a3-045b-400d-b730-"
            "48aafe8c5ee6", "OGL-Canada-2.0", "dfo", ("runs",), "canada",
            shows=("DFO stream counts, to check the lines",)),
    # ---- the app's own live reads ----
    Dataset("open_meteo", LIVE, "https://api.open-meteo.com/v1/", "CC-BY-4.0", "open_meteo", ("weather",),
            "open_meteo", shows=("the weather at a saved spot",)),
    Dataset("open_meteo_archive", LIVE, "https://archive-api.open-meteo.com/v1/", "CC-BY-4.0", "open_meteo",
            ("weather",), "open_meteo", shows=("the last few days of weather",)),
    Dataset("esri_imagery", LIVE, "https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/",
            "Esri-Terms", "esri", ("imagery",), "esri", shows=("the Satellite view on the web app, online only",)),
    # (T1411) the Maps SDK reads mapbox://mapbox.satellite from Mapbox's API host (the app's probe asks that host)
    Dataset("mapbox_satellite", LIVE, "https://api.mapbox.com/", "Mapbox-Terms", "mapbox",
            ("imagery_mapbox",), "mapbox", shows=("the Satellite view on the phone apps, and the satellite areas you save for offline use",)),
    Dataset("lucide_icons", BUILD, "https://lucide.dev (lucide-static v0.460.0, app/LICENSES/lucide.txt)", "ISC",
            "lucide", ("icons",), "lucide", shows=("the app's icons",)),
    Dataset("fontawesome_icons", BUILD, "https://fontawesome.com (Font Awesome Free v7, app/LICENSES/fontawesome.txt)", "CC-BY-4.0",
            "fontawesome", ("access_icons",), "fontawesome", shows=("the map's boat launch, dock, marina and campground marks",)),
    Dataset("switch_fish", BUILD, "https://commons.wikimedia.org/wiki/File:Oncorhynchus_nerka.jpg (and :Oncorhynchus_mykiss_mid_res_150dpi.jpg)",
            "PD-USGov", "usfws", ("switch_fish",), "switch_fish",
            shows=("the two fish on the map's Game fish and Salmon switch",)),
)
DATASETS = {d.key: d for d in _D}

#: THE SOURCES WHOSE DATE A RELEASE STATES (the manifest's `sources`), in the order the app lists them
RELEASE_KEYS: Tuple[str, ...] = tuple(d.release_key for d in _D if d.release_key)

assert len(LICENCES) == len(_L) and len(PUBLISHERS) == len(_P) and len(CREDITS) == len(_C) and len(DATASETS) == len(_D)
assert len(set(RELEASE_KEYS)) == len(RELEASE_KEYS)


def record(dataset: str) -> dict:
    """The `_licence` record of a source FILE: what its `<stem>.source.json` holds (and, for an ODbL file that carries
    one inside, the in-file record). Its licence (`spdx` where SPDX has an id, else `name`), the words to credit it
    with (the licence's own, else its credit row's), the licence's url, who publishes it, the dataset's own page and
    what in the file it covers. A record, never read by a build (AGENTS 19)."""
    d = DATASETS[dataset]
    if d.kind != FILE:
        raise ValueError(f"{dataset} is a {d.kind}: only a source file carries a licence record")
    out = licence_record(d.licence, d.publisher, d.page, d.covers, credit=d.credits[0])
    return out


def credit_line(dataset: str) -> str:
    """The credit line that names one dataset (the water facts' `credit`): its row's words when the row names it
    already, else the licence's words and the dataset's `title`."""
    d = DATASETS[dataset]
    words = CREDITS[d.credits[0]].wording
    if d.title is None:
        return words
    return f"{LICENCES[d.licence].attribution.rstrip('.')}: {d.title}"


def licence_record(licence: str, publisher: str, source: Optional[str], applies_to: Optional[str],
                   credit: Optional[str] = None) -> dict:
    """The record shape (`record`), from its parts: a LICENCES id, a PUBLISHERS id, the source page, what it covers.
    An unknown licence or publisher, or a record without its page or cover, is refused."""
    if licence not in LICENCES:
        raise ValueError(f"no licence {licence!r}: one of {', '.join(LICENCES)} (pipeline.common.sources.LICENCES)")
    if publisher not in PUBLISHERS:
        raise ValueError(f"no publisher {publisher!r}: one of {', '.join(PUBLISHERS)} (pipeline.common.sources)")
    if not (source and applies_to):
        raise ValueError(f"a {licence} record names its publisher, its source page and what it applies to")
    lic = LICENCES[licence]
    words = lic.attribution or (CREDITS[credit].wording if credit else None)
    out = {"spdx": lic.spdx} if lic.spdx else {"name": lic.name}
    out.update({"attribution": words, "url": lic.url})
    if lic.notice:
        out["notice"] = lic.notice
    out.update({"publisher": PUBLISHERS[publisher].name, "source": source, "applies_to": applies_to})
    return out


def licence_of_record(rec: dict) -> str:
    """The LICENCES id a record names (its `spdx`, else its `name`)."""
    hits = [k for k, v in LICENCES.items() if (v.spdx == rec["spdx"] if rec.get("spdx") else v.name == rec.get("name"))]
    if not hits:
        raise ValueError(f"a licence record names no registry licence: spdx {rec.get('spdx')!r}, name "
                         f"{rec.get('name')!r} (pipeline.common.sources.LICENCES)")
    return hits[0]


def dataset_at(rel: str) -> Dataset:
    """The FILE dataset at `rel` (its path under the source root today)."""
    hits = [d for d in _D if d.kind == FILE and d.path == rel.rstrip("/")]
    if len(hits) != 1:
        raise KeyError(f"no source dataset at {rel!r} (pipeline.common.sources.DATASETS)")
    return hits[0]


# ---------------------------------------------------------------------------------------------------------------------
# The credits page, composed (owner 2026-11-30: "generate the credits page from the licenses under the hood so they
# never diverge"): a row's words are its datasets' phrases, in the registry's order, never typed as a whole
# ---------------------------------------------------------------------------------------------------------------------


def contributions(k: str, datasets=None, committed=None) -> list:
    """What each source puts under credit row `k`, in one fixed order: the datasets in registry order (each shown in
    the app: `in_app`), then the committed ODbL files that carry a phrase of their own."""
    ds = DATASETS if datasets is None else datasets
    out = [d.shows[d.credits.index(k)] for d in ds.values() if d.in_app and k in d.credits]
    return out + [f.shows for f in (ODBL_COMMITTED if committed is None else committed) if f.credit == k and f.shows]


def sentence(parts) -> str:
    """THE ONE COMPOSITION (the credits page, NOTICE, the ODbL page): each phrase its own short sentence, capitalised
    and ended with a full stop, joined by a space (owner 2026-11-30: no "; and" chains)."""
    return " ".join(p[0].upper() + p[1:] + "." for p in parts)


def compose_shows(k: str, datasets=None, committed=None) -> str:
    """A credit row's "shows" sentence: its contributions (`sentence`), then the row's own note."""
    parts = contributions(k, datasets, committed)
    if not parts:
        raise ValueError(f"credit row {k!r}: no dataset puts anything in the app under it")
    return sentence(parts) + (f" {CREDITS[k].note}" if CREDITS[k].note else "")


def section_shows(section: str) -> Optional[str]:
    """What a NOTICE section's sources put in the app, composed as the credit rows are (`sentence`): its datasets in
    registry order, then (the ODbL section) the committed OSM files' phrases. None: nothing shown in the app."""
    parts = [d.shows[0] for d in DATASETS.values() if d.in_app and d.notice == section]
    parts += [f.shows for f in ODBL_COMMITTED if f.shows and section == "osm"]
    return sentence(parts) if parts else None


def compose_files(k: str, datasets=None) -> Tuple[Tuple[str, Optional[str]], ...]:
    """(ODbL, T235) The repo files an OpenStreetMap row links: data/LICENSE-ODbL.md, the committed files it is made
    from (ODBL_COMMITTED's order), and the fetcher when any of its data is fetched rather than committed."""
    ds = DATASETS if datasets is None else datasets
    if not any(p == "osm" for p, _ in CREDITS[k].publisher):
        return ()
    srcs = [d for d in ds.values() if k in d.credits and d.in_app]
    files = [f.name for f in ODBL_COMMITTED if f.credit == k]
    committed = {f.key for f in ODBL_COMMITTED}                 # a committed source dataset's OdbFile has its key
    fetched = any(d.kind == FILE and d.key not in committed for d in srcs)
    return ((ODBL_NOTICE, "LICENSE-ODbL.md (which files and entries)"), *((f, None) for f in files),
            *(((FETCH_DATA, "fetch_data.py (how the layers are built)"),) if fetched else ()))


def credit_rows() -> list:
    """THE CREDITS PAGE's licence list, whole, in its order: what `pipeline.tools.emit.sources` writes for the app."""
    return [{"k": c.k, "name": c.name, "from": c.publisher_text, "heading": c.heading, "shows": compose_shows(c.k), "licence": c.licence,
             "wording": c.wording, "url": c.url, "files": compose_files(c.k),
             # a row spanning further licences carries each with its words and text, so the page credits every one
             "also": [{"licence": lic, "wording": words, "url": LICENCES[lic].url} for lic, words in c.also]}
            for c in CREDITS.values()]
