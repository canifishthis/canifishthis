/** (T235 / T236) the licences list and the legal lines, pinned as finished strings (AGENTS 33). */
import { describe, expect, it } from "vitest";
import { asOfLine, FIRST_RUN_VERSION, firstRunAccepted, LEGAL_WORDS, regsAsOfDay } from "./legal";
import { LICENCE_ROWS, LICENCES, licencesVM, REPO_BLOB } from "./licences";
import { MAP_CREDITS } from "./sources";
import { MENU_WORDS } from "./words";

const NOW = Date.parse("2026-10-28T18:00:00Z");

describe("the regulations' as-of line (T236)", () => {
  it("says the release's day, the salmon feed's age and the in-season feed's age", () => {
    expect(asOfLine({ release: { published: "2026-10-27" }, salmonAt: "2026-10-28T15:00:00Z",
                      inSeasonAt: "2026-10-28T17:00:00Z", now: NOW }))
      .toBe("Regulations as of Oct 27, 2026 · salmon rules checked 3h ago · in-season 1h ago");
  });
  it("(T548) an in-season feed not rewritten for more than a day says it is likely out of date", () => {
    // (T549 item 7, 6a56c583e) the line is the daily feeds' 30 h (`STALE_AFTER.inseason`): a day's check plus margin for a
    // late run; at exactly a day it flickered "likely out of date" at every daily write
    expect(asOfLine({ release: { published: "2026-10-27" }, inSeasonAt: "2026-10-27T11:00:00Z", now: NOW }))
      .toBe("Regulations as of Oct 27, 2026 · in-season 31h ago, likely out of date");
    expect(asOfLine({ release: { published: "2026-10-27" }, inSeasonAt: "2026-10-27T12:00:00Z", now: NOW }))
      .toBe("Regulations as of Oct 27, 2026 · in-season 30h ago");
    expect(asOfLine({ release: { published: "2026-10-27" }, inSeasonAt: "2026-10-27T17:00:00Z", now: NOW }))
      .toBe("Regulations as of Oct 27, 2026 · in-season 25h ago");
  });
  it("leaves the salmon part out on a page with no salmon, and says the release's own salmon file", () => {
    expect(asOfLine({ release: null, inSeasonAt: null, now: NOW }))
      .toBe("Regulations: release date not stated · in-season not checked");
    expect(asOfLine({ release: null, salmonAt: null, inSeasonAt: null, now: NOW }))
      .toBe("Regulations: release date not stated · salmon from the release · in-season not checked");
  });
  it("without its own date, the release's newest regulation input (synopsis or DFO), never another source", () => {
    expect(regsAsOfDay({ sources: { synopsis: { date: "2025-04-01" }, dfo: { date: "2026-08-28" } } })).toBe("2026-08-28");
    expect(regsAsOfDay({ sources: { synopsis: { date: "2025-04-01" }, dfo: { date: null } } })).toBe("2025-04-01");
    expect(regsAsOfDay({ published: "not a day", sources: null })).toBeNull();
  });
  it("(T251) the published day wins over the newest input day; an older release without it falls back", () => {
    const sources = { synopsis: { date: "2025-04-01" }, dfo: { date: "2026-08-28" } };
    expect(regsAsOfDay({ published: "2026-10-28", sources })).toBe("2026-10-28");
    expect(regsAsOfDay({ published: null, sources })).toBe("2026-08-28");
  });
  it("the foot line and the first-run notice say what the owner asked for", () => {
    expect(LEGAL_WORDS.footer).toBe("Not legal advice — the B.C. Synopsis and DFO notices are the authority.");
    expect(LEGAL_WORDS.firstRun.points.map((x) => x.body).join(" ")).toContain("not legal advice");
    expect(LEGAL_WORDS.firstRun.points.map((x) => x.title)).toEqual(["Not the official regulations", "The official sources decide", "Regulations change in season"]);
    expect(LEGAL_WORDS.firstRun.sources).toBe(MENU_WORDS.items.sources.label);
    expect(MENU_WORDS.about.notOfficial).toContain("Nothing in this app is legal advice.");
  });
  it("(T1163 G15) the first-run notice says the whole of it, with the non-affiliation sentence in the first point", () => {
    // (T1152) what the app does, first: the words a new visitor and Google read on the home page
    expect(LEGAL_WORDS.firstRun.lead).toBe("Can I Fish This? shows the B.C. fishing regulations on a map. Tap a river or lake to see if it is open today, what you can keep, and how the water is running.");
    expect(LEGAL_WORDS.firstRun.points.map((x) => `${x.title}: ${x.body}`)).toEqual([
      "Not the official regulations: This app reads the B.C. Freshwater Fishing Regulations Synopsis, the Province's "
        + "in-season changes and DFO's salmon notices onto a map. It is not legal advice. This app is not affiliated "
        + "with, endorsed by, or sponsored by the Province of British Columbia or Fisheries and Oceans Canada (DFO).",
      "The official sources decide: The B.C. Synopsis, the Province's in-season changes and DFO's notices are the authority. "
        + "Check them before you fish.",
      "Regulations change in season: Closures and limits can change at short notice, and this app can be out of date. "
        + "You are responsible for following the regulations where you fish.",
    ]);
  });
  it("first run: accepted only by the current version", () => {
    expect(firstRunAccepted(FIRST_RUN_VERSION)).toBe(true);
    expect(firstRunAccepted(null)).toBe(false);
    expect(firstRunAccepted("disclaimer-0")).toBe(false);
  });
});

describe("Sources and licences (T235)", () => {
  it("lists every dataset once, each with a licence it names", () => {
    const keys = LICENCE_ROWS.map((r) => r.k);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of ["synopsis", "dfo", "fwa", "osm", "obstacles", "hydat", "forecast", "runs", "weather", "imagery"])
      expect(keys).toContain(k);
    for (const r of licencesVM().rows) expect(r.licenceLabel).toBe(LICENCES[r.licence].label);
  });
  it("carries each licence's required words: OGL-BC, OGL-Canada, ODbL, DFO's non-endorsement", () => {
    const w = Object.fromEntries(LICENCE_ROWS.map((r) => [r.k, r.wording]));
    expect(w.fwa).toBe("Contains information licensed under the Open Government Licence – British Columbia.");
    expect(w.hydat).toBe("Contains information licensed under the Open Government Licence – Canada.");
    expect(w.osm).toBe("© OpenStreetMap contributors");
    expect(w.dfo).toContain("not an official version");
  });
  it("the forecast's words are the Province's verbatim, the same as the Conditions credits", () => {
    expect(MAP_CREDITS).toContain(LICENCE_ROWS.find((r) => r.k === "forecast")!.wording);
  });
  it("lists the four city stream layers, each with its own licence and no ODbL offer line", () => {
    for (const k of ["abbotsford", "burnaby", "portmoody", "squamish"]) {
      const r = licencesVM().rows.find((x) => x.k === k)!;
      expect(r.licenceUrl).toMatch(/^https:/);
      expect(r.wording).toContain("Open Government Licence");
    }
    expect(licencesVM()).not.toHaveProperty("odbl");
    expect(MENU_WORDS.items.sources.label).toBe("Sources and licences");
  });
  it("(owner 2026-10-29) Burnaby uses the BC statement verbatim; Abbotsford keeps its own 'licenced' spelling", () => {
    const row = (k: string) => licencesVM().rows.find((x) => x.k === k)!;
    expect(row("burnaby").wording).toBe("Contains information licensed under the Open Government Licence – British Columbia.");
    expect(row("abbotsford").wording).toBe("Contains information licenced under the Open Government Licence – City of Abbotsford.");
    expect(row("burnaby").licenceUrl).toBe("https://data.burnaby.ca/pages/open-government-licence");
    expect(row("abbotsford").licenceUrl).toBe("https://opendata-abbotsford.hub.arcgis.com/pages/city-of-abbotsford-open-data-licence");
  });
  it("(T1332) each water-facts source is listed with its schema credit, word for word", () => {
    const w = Object.fromEntries(LICENCE_ROWS.map((r) => [r.k, [r.licence, r.wording]]));
    const ogl = "Contains information licensed under the Open Government Licence – British Columbia";
    expect(w.fishobs).toEqual(["oglBc", `${ogl}: Known BC Fish Observations and BC Fish Distributions`]);
    expect(w.lakesurveys).toEqual(["oglBc", `${ogl}: Lake Inventory Surveys (FISS)`]);
    expect(w.recsites).toEqual(["oglBc", `${ogl}: Recreation Sites and Trails BC`]);
    expect(w.bcparks).toEqual(["oglBc", `${ogl}: BC Parks`]);
    expect(w.fwaobstructions).toEqual(["oglBc", `${ogl}: Freshwater Atlas Obstructions`]);
    expect(w.habitataccess).toEqual(["oglBc", `${ogl}: Freshwater fish habitat accessibility model (Province of B.C.)`]);
    expect(w.thermalscapes).toEqual(["cc0", "Stream thermalscapes: Weller, J.D. et al. (2023), CC0, Zenodo 10.5281/zenodo.8048298"]);
    expect(w.cabd).toEqual(["ccBySaNc", "Canadian Aquatic Barriers Database, Canadian Wildlife Federation (CC BY-NC-SA 4.0)"]);
  });
  it("(owner 2026-10-28) links the ODbL files on GitHub, and credits OpenStreetMap for the no-access land", () => {
    const osm = licencesVM().rows.find((r) => r.k === "osm")!;
    // (T1333) the files are the registry's, composed from the OSM sources the row credits: the whole list, labelled
    expect(osm.files.map((f) => `${f.label} ${f.url.slice(REPO_BLOB.length + 1)}`)).toEqual([
      "LICENSE-ODbL.md (which files and entries) data/LICENSE-ODbL.md", "places.json data/source/osm/places.json",
      "streams.geojson data/source/osm/streams.geojson",
      "added_streams.json data/curated/waters/added_streams.json",
      "added_lakes.geojson data/curated/waters/added_lakes.geojson",
      "found_names.json data/curated/waters/found_names.json", "name_variants.json data/curated/waters/name_variants.json",
      "cuts.json data/curated/waters/cuts.json",
      "fwa_corrections.json data/curated/waters/fwa_corrections.json",
      "river-places.json app/packages/map/src/river-places.json",
      "fetch_data.py (how the layers are built) data/fetch_data.py"]);
    // (T667) WHICH repo files the list links is checked in tools/legal-files.test.ts (core reads no repo file)
    // (T995) on the trunk: the whole link, not a prefix (AGENTS 33)
    expect(REPO_BLOB).toBe("https://github.com/canifishthis/canifishthis/blob/main");
    const land = licencesVM().rows.find((r) => r.k === "osmland")!;
    expect([land.licence, land.wording]).toEqual(["odbl", "© OpenStreetMap contributors"]);
    expect(land.shows).toBe("Land you may not enter, or may enter only with a permit (such as city watersheds and military "
      + "land). Treaty land and other Indigenous land.");
    // (T1647) the reserves are the federal map's: under the parks row, with the words that licence asks for
    const parks = licencesVM().rows.find((r) => r.k === "access")!;
    expect(parks.shows).toBe("Provincial parks and ecological reserves. National parks. Indian reserve land. Historic sites. "
      + "Wildlife management areas. Private land (ParcelMap BC).");
    expect(licencesVM().rows.find((r) => r.k === "access")!.shows).not.toMatch(/no-access/);
  });
  it("(T1333) the rows are the one source registry's, each row's words composed from the datasets it credits", () => {
    const row = (k: string) => licencesVM().rows.find((x) => x.k === k)!;
    // (owner 2026-11-30: "access only is acceptable risk") the lake depth vector charts are OGL-BC, no permission record
    const d = row("depth");
    expect([d.name, d.from, d.shows, d.licenceLabel, d.licenceUrl, d.wording, d.url, d.also]).toEqual([
      "Lake depth maps (vector)", "Province of British Columbia",
      "Depth lines and their numbers, in metres. Which lakes have a chart. Depths read from a lake's chart.",
      "Open Government Licence – British Columbia",
      "https://www2.gov.bc.ca/gov/content/data/policy-standards/data-policies/open-data/open-government-licence-bc",
      "Contains information licensed under the Open Government Licence – British Columbia.",
      "https://catalogue.data.gov.bc.ca", []]);
    // (T1332) OpenStreetMap credits the access points (launches, marinas, docks); Rec Sites its places on the map
    expect(row("osm").shows).toBe("Roads, towns and land on the basemap. Town names in search. Two side channels "
      + "(Northrop Channel, Ruskin Channel). Boat launches, marinas and docks. Thirteen lake and pond outlines. Some local "
      + "water names. Some bridges, dams and falls where a rule starts or ends. A short stretch of Weaver Creek. Some river place names. Offered under the ODbL in the app's public repository.");
    expect(row("recsites").shows).toBe("Launches, roads, campsites and docks at a water, and recreation sites on the "
      + "map.");
    // a row spanning a further licence names it, linked, with its words unless the row's own words hold them
    expect(row("dfo").also).toEqual([{ licenceLabel: "Open Government Licence – Canada",
      licenceUrl: "https://open.canada.ca/en/open-government-licence-canada",
      wording: "Contains information licensed under the Open Government Licence – Canada." }]);
    expect(row("runs").also).toEqual([{ licenceLabel: "Open Government Licence – Canada",
      licenceUrl: "https://open.canada.ca/en/open-government-licence-canada", wording: null }]);
    expect(row("stocking").also).toEqual([]);
    // the licence is named by its text; the ODbL's words link to OpenStreetMap's copyright page (the map's credits)
    expect([row("osm").licenceLabel, row("osm").licenceUrl]).toEqual(["Open Database License (ODbL) 1.0",
      "https://opendatacommons.org/licenses/odbl/1-0/"]);
  });
});
