/**
 * (T235, owner 2026-10-28) SOURCES AND LICENCES: every dataset the app shows, who publishes it, the licence or
 * permission it is used under (linked), and the words that licence asks for — on the Sources and licences page (More,
 * and About's link). The map's own credit control names the same publishers (`@app/map` credits.ts); a sheet that shows
 * one source's data credits it at its foot (the salmon card, the Conditions fold, the obstacle sheet, run timing).
 *
 * Words only, no dates: each source's freshness is the More tab's (freshness.ts).
 */
import { REPO, TRUNK } from "../repo";
import { isIsoDay } from "../day";
import { MENU_WORDS } from "./words";
import depthPermissionFile from "./depthPermission.json" with { type: "json" };

/** The licences, named and linked once. */
export const LICENCES = {
  oglBc: { label: "Open Government Licence – British Columbia",
           url: "https://www2.gov.bc.ca/gov/content/data/open-data/open-government-licence-bc" },
  oglCanada: { label: "Open Government Licence – Canada", url: "https://open.canada.ca/en/open-government-licence-canada" },
  odbl: { label: "Open Database License (ODbL) 1.0", url: "https://www.openstreetmap.org/copyright" },
  bcCopyright: { label: "Province of British Columbia copyright terms",
                 url: "https://www2.gov.bc.ca/gov/content/home/copyright" },
  canadaTerms: { label: "Government of Canada terms and conditions (non-commercial reproduction)",
                 url: "https://www.dfo-mpo.gc.ca/terms-conditions-avis-eng.htm" },
  ccBy: { label: "Creative Commons Attribution 4.0 (CC BY 4.0)", url: "https://creativecommons.org/licenses/by/4.0/" },
  cc0: { label: "Creative Commons Zero (CC0 1.0)", url: "https://creativecommons.org/publicdomain/zero/1.0/" },
  ccBySaNc: { label: "Creative Commons Attribution-NonCommercial-ShareAlike 4.0 (CC BY-NC-SA 4.0)",
              url: "https://creativecommons.org/licenses/by-nc-sa/4.0/" },
  esri: { label: "Esri Master Agreement / World Imagery terms of use",
          url: "https://www.esri.com/en-us/legal/terms/full-master-agreement" },
  permission: { label: "Used with the publisher's written permission", url: null },
  /** (T1270) the owner's word that permission was granted, with where it is written NOT YET CITED: the page says so, in these words */
  permissionUncited: { label: "Used with the publisher's permission (the written record is not cited here yet)", url: null },
  isc: { label: "ISC licence", url: "https://lucide.dev/license" },
  oglAbbotsford: { label: "City of Abbotsford Open Data Licence",
                   url: "https://opendata-abbotsford.hub.arcgis.com/pages/city-of-abbotsford-open-data-licence" },
  oglBurnaby: { label: "Open Government Licence – City of Burnaby", url: "https://data.burnaby.ca/pages/open-government-licence" },
  oglPortMoody: { label: "Open Government Licence – Port Moody (Open Data Terms of Use)",
                  url: "https://www.portmoody.ca/city-government/open-data-portal/open-data-terms-of-use/" },
  oglSquamish: { label: "Open Government Licence – Squamish",
                 url: "https://squamish.ca/government-and-administration/maps-and-data/open-data/" },
} as const;
export type LicenceKey = keyof typeof LICENCES;

/**
 * (owner 2026-10-28) THE REPO IS PUBLIC, so the OpenStreetMap-derived data in it is offered under the ODbL from there:
 * each file carries its own `_licence` record and `data/LICENSE-ODbL.md` lists exactly which files and entries. These are
 * links to those files on GitHub, on the trunk (`TRUNK`, T995: `main`).
 */
export const REPO_URL = `https://github.com/${REPO}`;
export const REPO_BLOB = `${REPO_URL}/blob/${TRUNK}`;
const repoFile = (path: string, label = path.split("/").pop()!) => ({ label, url: `${REPO_BLOB}/${path}` });

/** A data file in the repo a row's licence applies to, linked. */
export interface LicenceFile { readonly label: string; readonly url: string }

export interface LicenceRow {
  readonly k: string;
  /** the dataset, as the app names it */
  readonly name: string;
  /** who publishes it */
  readonly from: string;
  /** what the app shows from it */
  readonly shows: string;
  readonly licence: LicenceKey;
  /** the words the licence or the publisher asks for, verbatim; null: a credit by name is enough */
  readonly wording: string | null;
  /** the publisher's page for the dataset */
  readonly url: string | null;
  /** (ODbL) the files in this repo that hold the data, linked on GitHub; absent: none */
  readonly files?: readonly LicenceFile[];
}

/** (owner 2026-10-28) the OpenStreetMap-derived files in the repo, offered under the ODbL (data/LICENSE-ODbL.md). */
export const ODBL_FILES: readonly LicenceFile[] = [
  repoFile("data/LICENSE-ODbL.md", "LICENSE-ODbL.md (which files and entries)"),
  repoFile("data/source/bc_places.json"),
  repoFile("data/curated/waters/found_names.json"),
  repoFile("data/curated/waters/added_lakes.geojson"),
  repoFile("data/curated/waters/added_streams.json"),
  repoFile("data/source/municipal/osm_streams.geojson"),
  repoFile("data/curated/waters/cuts.json"),
];
/** the fetch that builds the access land and reserve layers from OpenStreetMap (not committed: built, then shipped) */
export const ODBL_LAND_FILES: readonly LicenceFile[] = [
  repoFile("data/LICENSE-ODbL.md", "LICENSE-ODbL.md (which files and entries)"),
  repoFile("data/fetch_data.py", "fetch_data.py (how the layers are built)"),
];

/**
 * (T1270, owner 2026-11-26: "we have the license permission for this all vector lake maps"; 2026-11-28: it exists as "An
 * email or letter") WHERE THE PERMISSION FOR THE PROVINCE'S VECTOR LAKE DEPTH MAPS IS WRITTEN: ONE data file,
 * `depthPermission.json`, read here. THREE states, no default; a malformed file throws, naming the file and the field (W46):
 *   not-recorded           the permission's date and sender are not written down and the owner has said nothing: BLOCKS a
 *                          final release (and every later step is told).
 *   owner-accepted-interim today. (`shipRuling`, T1270: the owner's 2026-11-28 ship ruling, words + day, lets the final pass.) The owner's words VERBATIM and the day HE said them (`owner`, `date`: his acceptance, never
 *                          the letter's date); the letter's own date and sender are ABSENT (no `from`, no `kind`): not
 *                          filled, not invented. Every step before the final one runs; the final release still REFUSES, naming
 *                          the two facts to fill in. The credit and the Sources row read as for not-recorded.
 *   recorded       `kind` ("email" or "letter"), `from` (who gave it) and `date` (YYYY-MM-DD), all three required, none
 *                  invented; no address field exists (an email or a letter has no link).
 * The check `app/tools/check-open-records.mjs` (`pnpm records`) lists a record that is not `recorded`; with `--release` it
 * refuses one, and `pipeline/release.py --final` runs it (T1270).
 */
export type PermissionRecord =
  | { readonly state: "not-recorded" }
  | { readonly state: "owner-accepted-interim"; readonly owner: string; readonly date: string;
      /** (T1270) the owner's ship ruling: his words and the day; the release check passes the final only on the exact sentence */
      readonly shipRuling?: { readonly words: string; readonly date: string } }
  | { readonly state: "recorded"; readonly kind: "email" | "letter"; readonly from: string; readonly date: string };

const text = (o: Record<string, unknown>, k: string): string => {
  const v = o[k];
  if (typeof v !== "string" || !v.trim()) throw new Error(`depthPermission.json: "${k}" is required: a non-empty string`);
  return v;
};
/** The one reader of the record file: whole, or it throws naming the file and what is wrong. */
export function readPermission(raw: unknown): PermissionRecord {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new Error("depthPermission.json: must be an object");
  const o = raw as Record<string, unknown>;
  const only = (...keys: string[]) => {
    const extra = Object.keys(o).filter((k) => k !== "state" && !keys.includes(k));
    if (extra.length) throw new Error(`depthPermission.json: unknown field(s) ${extra.join(", ")} for state ${String(o.state)}`);
  };
  switch (o.state) {
    case "not-recorded": only(); return { state: "not-recorded" };
    case "owner-accepted-interim": {
      only("owner", "date", "shipRuling");
      const date = text(o, "date");
      if (!isIsoDay(date)) throw new Error('depthPermission.json: "date" must be a real day, YYYY-MM-DD');
      const base = { state: "owner-accepted-interim" as const, owner: text(o, "owner"), date };
      if (o.shipRuling === undefined) return base;
      const sr = o.shipRuling;
      if (typeof sr !== "object" || sr === null || Array.isArray(sr)) throw new Error('depthPermission.json: "shipRuling" must be an object { words, date }');
      const srec = sr as Record<string, unknown>;
      const bad = Object.keys(srec).filter((k) => k !== "words" && k !== "date");
      if (bad.length) throw new Error(`depthPermission.json: unknown field(s) ${bad.join(", ")} in "shipRuling"`);
      const sdate = text(srec, "date");
      if (!isIsoDay(sdate)) throw new Error('depthPermission.json: "shipRuling.date" must be a real day, YYYY-MM-DD');
      return { ...base, shipRuling: { words: text(srec, "words"), date: sdate } };
    }
    case "recorded": {
      only("kind", "from", "date");
      if (o.kind !== "email" && o.kind !== "letter") throw new Error('depthPermission.json: "kind" is required: "email" or "letter"');
      const date = text(o, "date");
      if (!isIsoDay(date)) throw new Error('depthPermission.json: "date" must be a real day, YYYY-MM-DD');
      return { state: "recorded", kind: o.kind, from: text(o, "from"), date };
    }
    default: throw new Error(`depthPermission.json: "state" must be not-recorded, owner-accepted-interim or recorded, not ${String(o.state)}`);
  }
}
export const DEPTH_PERMISSION: PermissionRecord = readPermission(depthPermissionFile);

/** What a source's row says about its permission, from its record. */
export function permissionTerms(r: PermissionRecord): { licence: LicenceKey; wording: string | null; url: string | null } {
  return r.state === "recorded"
    ? { licence: "permission", wording: `Written permission from ${r.from} (${r.kind}, ${r.date}).`, url: null }
    : { licence: "permissionUncited", wording: null, url: null };
}

const OGL_BC_WORDS = "Contains information licensed under the Open Government Licence – British Columbia.";
/** (T1332) the water facts' credits, word for word as `pipeline/atlas/water_facts/schema.py` SOURCES `credit` says */
const OGL_BC_CREDIT = "Contains information licensed under the Open Government Licence – British Columbia";
const OGL_CA_WORDS = "Contains information licensed under the Open Government Licence – Canada.";

/**
 * THE LIST, in the order the page reads: the regulations, the water and the map, the conditions, the fish, the rest.
 * (Run timing shows only while that mode is on; it is listed so a reader can find its terms.)
 */
export const LICENCE_ROWS: readonly LicenceRow[] = [
  { k: "synopsis", name: "Freshwater Fishing Regulations Synopsis", from: "Province of British Columbia",
    shows: "The regulations the app reads, and a copy of the printed book.", licence: "bcCopyright",
    wording: "© Province of British Columbia. This app is not the official version and is not endorsed by the Province.",
    url: "https://www2.gov.bc.ca/gov/content/sports-culture/recreation/fishing-hunting/fishing/fishing-regulations" },
  { k: "inseason", name: "In-season regulation changes", from: "Province of British Columbia",
    shows: "Banners on the waters they name, as the Province wrote them.", licence: "bcCopyright", wording: null,
    url: "https://www2.gov.bc.ca/gov/content/sports-culture/recreation/fishing-hunting/fishing/fishing-regulations#In-Season-changes" },
  { k: "dfo", name: "Freshwater salmon sport fishing regulations", from: "Fisheries and Oceans Canada (DFO)",
    shows: "Salmon limits and closures, the Salmon map colours.", licence: "canadaTerms",
    wording: "Reproduced from Fisheries and Oceans Canada. This is not an official version, and it was not made in "
      + "affiliation with, or with the endorsement of, the Government of Canada.",
    url: "https://www.pac.dfo-mpo.gc.ca/fm-gp/rec/fresh-douce/index-eng.html" },
  { k: "fwa", name: MENU_WORDS.sources.names.fwa, from: "Province of British Columbia",
    shows: "Every stream, lake and wetland on the map, and their names.", licence: "oglBc", wording: OGL_BC_WORDS,
    url: "https://www2.gov.bc.ca/gov/content/data/geographic-data-services/topographic-data/freshwater" },
  { k: "gnis", name: "BC Geographical Names", from: "Province of British Columbia",
    shows: "Official water names.", licence: "oglBc", wording: OGL_BC_WORDS,
    url: "https://apps.gov.bc.ca/pub/bcgnws/" },
  { k: "osm", name: "OpenStreetMap", from: "© OpenStreetMap contributors",
    shows: "The basemap (roads, towns, land), the towns search finds, some local water names, a side channel the "
      + "Atlas does not have (Northrop Channel), five lake and pond outlines, and the position of some bridges, dams "
      + "and falls that mark where a regulation starts or ends. Offered under the ODbL in the app's public repository.",
    licence: "odbl", wording: "© OpenStreetMap contributors", url: "https://www.openstreetmap.org/copyright",
    files: ODBL_FILES },
  { k: "osmland", name: "No-access land and reserves (OpenStreetMap)", from: "© OpenStreetMap contributors",
    shows: "Land the public may not enter or may enter only with a permit (municipal watersheds such as Coquitlam, "
      + "military land, the Malcolm Knapp Research Forest), and Indian reserve and treaty land outlines.",
    licence: "odbl", wording: "© OpenStreetMap contributors", url: "https://www.openstreetmap.org/copyright",
    files: ODBL_LAND_FILES },
  { k: "protomaps", name: "Protomaps basemap", from: "© Protomaps", shows: "The basemap's tiles and style.",
    licence: "odbl", wording: "© Protomaps", url: "https://protomaps.com" },
  { k: "abbotsford", name: "City of Abbotsford stream layer", from: "City of Abbotsford",
    shows: "Streams the Atlas does not have, and their local names (Abbotsford).", licence: "oglAbbotsford",
    wording: "Contains information licenced under the Open Government Licence – City of Abbotsford.",
    url: "https://opendata-abbotsford.hub.arcgis.com" },
  { k: "burnaby", name: "City of Burnaby waterways layer", from: "City of Burnaby",
    shows: "Streams the Atlas does not have, and their local names (Burnaby).", licence: "oglBurnaby",
    wording: OGL_BC_WORDS,
    url: "https://data.burnaby.ca" },
  { k: "portmoody", name: "City of Port Moody stream layer (ESA streams)", from: "City of Port Moody",
    shows: "Streams the Atlas does not have, and their local names (Port Moody).", licence: "oglPortMoody",
    wording: "Contains information licensed under the Open Government Licence – Port Moody.",
    url: "https://www.portmoody.ca/city-government/open-data-portal/" },
  { k: "squamish", name: "District of Squamish watercourse layer", from: "District of Squamish",
    shows: "Streams the Atlas does not have, and their local names (Squamish).", licence: "oglSquamish",
    wording: "Contains information licensed under the Open Government Licence – Squamish.",
    url: "https://data.squamish.ca" },
  { k: "access", name: "Parks, ecological reserves and land title", from: "Province of British Columbia",
    shows: "National and provincial parks, ecological reserves, wildlife management areas and private land "
      + "(ParcelMap BC) on the map.", licence: "oglBc", wording: OGL_BC_WORDS,
    url: "https://catalogue.data.gov.bc.ca" },
  { k: "obstacles", name: "Fish obstacles: FISS, WRIS dams, PSCIS crossings", from: "Province of British Columbia",
    shows: "Falls, dams and culverts (the Fish obstacles layer).", licence: "oglBc", wording: OGL_BC_WORDS,
    url: "https://catalogue.data.gov.bc.ca" },
  // (T1332) the water facts: each source's credit as schema.SOURCES says it; OpenStreetMap's is the "osm" row above
  { k: "fishobs", name: "Known BC Fish Observations and BC Fish Distributions", from: "Province of British Columbia",
    shows: "Which fish have been seen in a water, and when.", licence: "oglBc",
    wording: `${OGL_BC_CREDIT}: Known BC Fish Observations and BC Fish Distributions`,
    url: "https://catalogue.data.gov.bc.ca" },
  { k: "lakesurveys", name: "Lake Inventory Surveys (FISS)", from: "Province of British Columbia",
    shows: "A lake's depth, water clarity, shoal share and survey report.", licence: "oglBc",
    wording: `${OGL_BC_CREDIT}: Lake Inventory Surveys (FISS)`, url: "https://catalogue.data.gov.bc.ca" },
  { k: "recsites", name: "Recreation Sites and Trails BC", from: "Province of British Columbia",
    shows: "Launches, roads in, campsites and docks at a water.", licence: "oglBc",
    wording: `${OGL_BC_CREDIT}: Recreation Sites and Trails BC`, url: "https://catalogue.data.gov.bc.ca" },
  { k: "bcparks", name: "BC Parks", from: "Province of British Columbia",
    shows: "Whether a park campground stands at a water.", licence: "oglBc",
    wording: `${OGL_BC_CREDIT}: BC Parks`, url: "https://bcparks.api.gov.bc.ca" },
  { k: "fwaobstructions", name: "Freshwater Atlas Obstructions", from: "Province of British Columbia",
    shows: "Falls, rapids and dams along a stream.", licence: "oglBc",
    wording: `${OGL_BC_CREDIT}: Freshwater Atlas Obstructions`, url: "https://catalogue.data.gov.bc.ca" },
  { k: "habitataccess", name: "Freshwater fish habitat accessibility model", from: "Province of British Columbia",
    shows: "How far up a stream salmon and steelhead are modelled to reach.", licence: "oglBc",
    wording: `${OGL_BC_CREDIT}: Freshwater fish habitat accessibility model (Province of B.C.)`,
    url: "https://catalogue.data.gov.bc.ca" },
  { k: "thermalscapes", name: "Stream thermalscapes", from: "Weller, J.D. et al. (2023)",
    shows: "A stream's modelled August water temperature.", licence: "cc0",
    wording: "Stream thermalscapes: Weller, J.D. et al. (2023), CC0, Zenodo 10.5281/zenodo.8048298",
    url: "https://doi.org/10.5281/zenodo.8048298" },
  { k: "cabd", name: "Canadian Aquatic Barriers Database", from: "Canadian Wildlife Federation",
    shows: "Fishways on a stream (not a complete list).", licence: "ccBySaNc",
    wording: "Canadian Aquatic Barriers Database, Canadian Wildlife Federation (CC BY-NC-SA 4.0)",
    url: "https://aquaticbarriers.ca" },
  { k: "stocking", name: "Fish stocking records", from: "Province of British Columbia (Fisheries Inventory)",
    shows: "Stocked lakes.", licence: "oglBc", wording: OGL_BC_WORDS,
    url: "https://www2.gov.bc.ca/gov/content/environment/plants-animals-ecosystems/fish/fish-and-habitat-data-and-information" },
  { k: "depth", name: "Lake depth maps (vector)", from: "Province of British Columbia",
    shows: "Depth lines, and their numbers in metres, on the lakes that have a chart.", ...permissionTerms(DEPTH_PERMISSION) },
  { k: "hydat", name: "Hydrometric data (HYDAT and real-time)", from: "Environment and Climate Change Canada",
    shows: "Gauge readings, flow history and the Conditions map.", licence: "oglCanada", wording: OGL_CA_WORDS,
    url: "https://wateroffice.ec.gc.ca" },
  { k: "forecast", name: "River forecasts (CLEVER, COFFEE, ELF)", from: "BC River Forecast Centre",
    // (T347) the Centre issues on working days: said where the sources are explained
    shows: "Forecast flows on the Conditions view. River forecasts are updated on weekdays.", licence: "bcCopyright",
    // REQUIRED VERBATIM wherever a forecast appears (sources.ts MAP_CREDITS holds the same words)
    wording: "Forecast data provided by the BC River Forecast Centre, Province of British Columbia, and used under the "
      + "Province's copyright terms (https://www2.gov.bc.ca/gov/content/home/copyright). Users should use the "
      + "information on this website with caution and at their own risk.",
    url: "https://www2.gov.bc.ca/gov/content/environment/air-land-water/water/drought-flooding-dikes-dams/river-forecast-centre" },
  { k: "runs", name: "Salmon run timing", from: "Pacific Salmon Foundation (Pacific Salmon Explorer); Fisheries and "
      + "Oceans Canada (NuSEDS)", shows: "The Run timing map and lines.", licence: "permission",
    wording: "Pacific Salmon Foundation, used with permission. NuSEDS: " + OGL_CA_WORDS,
    url: "https://www.salmonexplorer.ca" },
  { k: "weather", name: "Weather", from: "Open-Meteo.com", shows: "The weather on a saved spot.", licence: "ccBy",
    wording: "Weather data by Open-Meteo.com", url: "https://open-meteo.com" },
  { k: "imagery", name: "Satellite imagery", from: "Esri", shows: "The Satellite ground, online only.",
    licence: "esri", wording: "Powered by Esri · Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community",
    url: "https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9" },
  { k: "icons", name: "Lucide icons", from: "Lucide Contributors", shows: "The app's icons.", licence: "isc",
    wording: null, url: "https://lucide.dev" },
];

export const LICENCE_WORDS = {
  title: "Licences",
  intro: "Every dataset the app shows, the licence it is used under, and the words that licence asks for.",
  shows: "Shows",
  licence: "Licence",
  /** a licence link's spoken name: one per row, so a screen reader can tell the rows' same-named links apart */
  licenceFor: (name: string, licence: string) => `Licence for ${name}: ${licence}`,
  words: "Required wording",
  /** (ODbL) the row's files in the app's public repository */
  files: "Files (in the app's public repository)",
  /** a file link's spoken name: per row, as `licenceFor` (two rows link the same LICENSE-ODbL.md) */
  filesFor: (name: string, file: string) => `Files for ${name}: ${file}`,
  open: "Open the publisher's page",
  /** the About page's link here */
  fromAbout: "Sources and licences",
  /** the About page's link, with its go mark */
  fromAboutLink: "Sources and licences ›",
} as const;

export interface LicenceRowVM extends LicenceRow {
  readonly licenceLabel: string;
  readonly licenceUrl: string | null;
}
export interface LicencesVM {
  readonly title: string;
  readonly intro: string;
  readonly rows: readonly LicenceRowVM[];
}

export function licencesVM(): LicencesVM {
  return {
    title: LICENCE_WORDS.title, intro: LICENCE_WORDS.intro,
    rows: LICENCE_ROWS.map((r) => ({ ...r, licenceLabel: LICENCES[r.licence].label, licenceUrl: LICENCES[r.licence].url })),
  };
}
