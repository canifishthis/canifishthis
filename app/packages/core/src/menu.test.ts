/**
 * The menu's words and VMs (core/menu/). Whole strings (AGENTS 33): every sentence a page draws is pinned as the
 * reader will see it.
 */
import { describe, expect, it } from "vitest";
import {
  aboutEnvVM, aboutVM, contactVM, diagnosticRows, regsLapsed, regsLapsedMap, regsLapsedNote, sourceFreshness, glossaryRows, glossarySections, markedRuns, editDistance, isoDayWords,
  mailtoUrl, regsReportWhere, waterReportWhere, reportMessage, reportPayload, emailProblem, REPORT_REASONS, sourcesVM, whereLines, type Diagnostics, type SourceDateKey, type SourcesInput,
} from "./menu";
import { FISH_CREDITS } from "./regs/fish.generated";
import { IMAGERY_ATTRIBUTION } from "./imagery";
import { dataVM } from "./more";
import type { GlossaryTerm } from "./regs/inputs";
import { MENU_WORDS } from "./menu";
import { agoWords } from "./freshness";
import { hydatNotice, STALE_AFTER, type HydatNotice } from "./staleness";

const term = (id: string, t: string, says: string): GlossaryTerm => ({ id, term: t, says, pages: [80], quote: "", source: "" });
const TERMS = [
  term("single_barbless_hook", "Single barbless hook", "A hook with one point and no barb."),
  term("bait", "Bait", "Anything an angler offers a fish to eat, natural or scented."),
  term("artificial_fly", "Artificial fly", "A single barbless hook dressed with feathers, hair or thread."),
  term("éclosion", "Éclosion", "A made-up accented term."),
];

describe("the glossary", () => {
  it("lists every term alphabetically, accents folded, with its own plain words, letter and page", () => {
    expect(glossaryRows(TERMS).map((r) => r.term)).toEqual(["Artificial fly", "Bait", "Éclosion", "Single barbless hook"]);
    expect(glossaryRows(TERMS)[0]).toEqual({ id: "artificial_fly", term: "Artificial fly", letter: "A", cite: "p. 80",
                                             says: "A single barbless hook dressed with feathers, hair or thread.",
                                             termMarks: [], saysMarks: [] });
  });

  it("puts a term whose NAME matches before one whose words do", () => {
    expect(glossaryRows(TERMS, "barbless").map((r) => r.id)).toEqual(["single_barbless_hook", "artificial_fly"]);
  });

  it("needs every word of the query, in any case, accents folded", () => {
    expect(glossaryRows(TERMS, "HOOK single").map((r) => r.id)).toEqual(["single_barbless_hook", "artificial_fly"]);
    expect(glossaryRows(TERMS, "hook natural").map((r) => r.id)).toEqual([]);
    expect(glossaryRows(TERMS, "eclosion").map((r) => r.id)).toEqual(["éclosion"]);
    expect(glossaryRows(TERMS, "  ").length).toBe(4);
    expect(glossaryRows(TERMS, "sturgeon")).toEqual([]);
  });

  it("(T288) forgives a typo or two — in the name always, in the words for a longer word — and marks the match", () => {
    const more = [...TERMS, term("steelhead", "Steelhead", "A rainbow trout longer than 50 cm."),
                  term("stamp", "Steelhead Stamp", "A stamp you need to fish for steelhead.")];
    expect(glossaryRows(more, "barbles").map((r) => r.id)).toEqual(["single_barbless_hook", "artificial_fly"]);
    expect(glossaryRows(more, "steelhed").map((r) => r.id)).toEqual(["steelhead", "stamp"]);
    expect(glossaryRows(more, "stelhead stmp").map((r) => r.id)).toEqual(["stamp"]);
    const hit = glossaryRows(more, "barbles")[0]!;
    expect(hit.termMarks).toEqual([[7, 15]]);                       // "barbles" opens "barbless": the word is marked
    expect(markedRuns(hit.term, hit.termMarks)).toEqual([["Single ", false], ["barbless", true], [" hook", false]]);
    expect(glossaryRows(more, "steelhed")[0]!.termMarks).toEqual([[0, 9]]);   // a typo marks the whole word it found
    expect(glossaryRows(more, "éclos")[0]!.termMarks).toEqual([[0, 8]]);   // marks the original, accent and all
    // one typo in a 4-letter word finds a name, never a definition's word ("A single barbless hook" is artificial fly's);
    // under 4 letters, none
    expect(glossaryRows(more, "hool").map((r) => r.id)).toEqual(["single_barbless_hook"]);
    expect(glossaryRows(more, "hok")).toEqual([]);
    expect(glossaryRows(more, "bait")[0]!.termMarks).toEqual([[0, 4]]);
  });

  it("(T288) the A–Z: every term under its letter, the rail every letter, the empty ones dimmed", () => {
    const { sections, rail } = glossarySections(TERMS);
    expect(sections.map((s) => [s.letter, s.rows.map((r) => r.id)])).toEqual(
      [["A", ["artificial_fly"]], ["B", ["bait"]], ["E", ["éclosion"]], ["S", ["single_barbless_hook"]]]);
    expect(rail.length).toBe(26);
    expect(rail.filter((r) => r.has).map((r) => r.letter)).toEqual(["A", "B", "E", "S"]);
    expect(glossarySections([...TERMS, term("x", "50 cm", "")]).rail.at(-1)).toEqual({ letter: "#", has: true });
  });

  it("(T288) counts edits with a cap, a swap of two neighbours as one", () => {
    expect(editDistance("steelhed", "steelhead")).toBe(1);
    expect(editDistance("barbles", "barbless")).toBe(1);
    expect(editDistance("trotu", "trout")).toBe(1);
    expect(editDistance("hte", "the")).toBe(1);
    expect(editDistance("sturgeon", "steelhead")).toBe(3);
  });
});

describe("dates", () => {
  it("writes an ISO day in words and refuses anything else", () => {
    expect(isoDayWords("2026-07-15")).toBe("Jul 15, 2026");
    expect(isoDayWords("2026-13-01")).toBeNull();
    expect(isoDayWords("20260715")).toBeNull();
    expect(isoDayWords(null)).toBeNull();
  });

  it("says how old a live value is, at each edge, in the app's one convention", () => {
    const now = Date.UTC(2026, 9, 21, 18);
    const at = (ms: number) => new Date(now - ms).toISOString();
    expect(agoWords(at(20_000), now)).toBe("just now");
    expect(agoWords(at(29 * 60_000), now)).toBe("29 min ago");
    expect(agoWords(at(60 * 60_000), now)).toBe("1h ago");
    expect(agoWords(at(47 * 3_600_000), now)).toBe("47h ago");
    expect(agoWords(at(48 * 3_600_000), now)).toBe("2d ago");
    expect(agoWords("not a date", now)).toBe("unknown age");
  });
});

describe("about", () => {
  it("says what the app is, that it is not the official regulations, and every version", () => {
    expect(aboutVM({ appBuild: "1.2.0 (34)", release: "r-6960fe8201e3", tiles: "d768d6e135e62b99.c9f9604f12bf",
                     edition: "2025–2027 BC Freshwater Fishing Regulations Synopsis" }, "https://example.test/s.pdf"))
      .toEqual({
        what: "Can I Fish This? shows British Columbia's freshwater fishing regulations on a map. Tap a stream or a "
          + "lake to see what the regulations allow there on the day you choose. You also see what the water is doing.",
        notOfficial: "This app is not the official regulations. It is built from the B.C. Freshwater Fishing "
          + "Regulations Synopsis and other public sources, and it can be wrong or out of date. The B.C. Synopsis, the "
          + "Province's in-season changes and federal notices are the law: check them before you fish. Nothing in this app is legal advice.",
        notGov: "This app is not from the government. The Province of British Columbia and Fisheries and Oceans Canada "
          + "(DFO) did not make it, check it or pay for it.",
        official: { label: "Open the official B.C. Synopsis", url: "https://example.test/s.pdf" },
        versionsTitle: "Versions",
        versions: [
          { label: "Version", value: "1.2.0 (34)" },
          { label: "Data release", value: "r-6960fe8201e3" },
          { label: "Map tiles", value: "d768d6e135e62b99.c9f9604f12bf" },
          { label: "Regulations", value: "2025–2027 BC Freshwater Fishing Regulations Synopsis" },
        ],
        env: null,
      });
  });

  it("names the development bundle and says what is not stated, never inventing a version", () => {
    expect(aboutVM({ appBuild: null, release: null, tiles: null, edition: null }, "u").versions).toEqual([
      { label: "Version", value: "Not stated" },
      { label: "Data release", value: "Development bundle" },
      { label: "Map tiles", value: "Not stated" },
      { label: "Regulations", value: "Not stated" },
    ]);
  });

  // (T232) the data source: said in a development / staging build, never in production
  const ENV = { env: "staging", built: "staging", origin: "https://data-staging.canifishthis.ca", switchable: false,
                pending: null } as const;
  it("a staging build shows a badge and the origin, and no switch unless the build has one", () => {
    expect(aboutEnvVM(ENV)).toEqual({ badge: "STAGING", label: "Data source",
      value: "Staging · data-staging.canifishthis.ca", choose: null, note: null, failed: null });
  });
  it("a production build reading production says nothing; one with a switch does", () => {
    const prod = { ...ENV, env: "production", built: "production", origin: "https://data.canifishthis.ca" } as const;
    expect([aboutEnvVM(prod), aboutEnvVM(null), aboutVM({ appBuild: null, release: null, tiles: null, edition: null,
      dataEnv: prod }, "u").env]).toEqual([null, null, null]);
    expect(aboutEnvVM({ ...prod, switchable: true })?.badge).toBe("PRODUCTION");
  });
  it("a development build's switch marks the pending choice and says when it applies, whole", () => {
    const vm = aboutEnvVM({ ...ENV, switchable: true, pending: "local" });
    expect(vm?.choose).toEqual({ title: "Read data from (development builds only)", choices: [
      { k: "local", label: "Local", on: true }, { k: "staging", label: "Staging", on: false },
      { k: "production", label: "Production", on: false }] });
    expect(vm?.note).toBe("Local is used from the next start. Close and reopen the app.");
    expect(aboutEnvVM({ ...ENV, env: "local", built: "staging", origin: "http://192.168.1.20:39217", switchable: true })
      ?.note).toBe("Chosen here; this build was made for Staging.");
  });
});

describe("sources and credits (T167: references apart — no dates, no freshness; T1380: ONE list by publisher)", () => {
  const EDITION = "2025–2027 BC Freshwater Fishing Regulations Synopsis", TILES = "d768d6e135e62b99.c9f9604f12bf";

  it("is ONE list: a heading per publisher, each source once under it, the publisher never repeated on a row", () => {
    const vm = sourcesVM({ edition: EDITION, tiles: TILES });
    expect(vm.intro).toBe("Who publishes the data this app reads, and on what terms.");
    expect(vm).not.toHaveProperty("rows");
    expect(vm.licences.groups.map((g) => g.publisher)).toEqual([...new Set(vm.licences.rows.map((r) => r.heading))]);
    expect(vm.licences.groups.flatMap((g) => g.rows.map((r) => r.k)).sort()).toEqual(vm.licences.rows.map((r) => r.k).sort());
    const province = vm.licences.groups.find((g) => g.publisher === "Province of British Columbia")!;
    expect(province.rows.slice(0, 4).map((r) => r.name)).toEqual(
      ["Freshwater Fishing Regulations Synopsis", "B.C. fishing law, Schedule A", "In-season regulation changes", "Freshwater Atlas"]);
  });

  it("(T1380) the Synopsis edition, the map tiles' build and the kept satellite pictures sit under their own rows", () => {
    const rows = sourcesVM({ edition: EDITION, tiles: TILES }).licences.rows;
    const details = Object.fromEntries(rows.filter((r) => r.details.length).map((r) => [r.k, r.details]));
    expect(details).toEqual({
      synopsis: [EDITION],
      protomaps: ["Map tiles version d768d6e135e62b99.c9f9604f12bf"],
      imagery: ["Pictures you have viewed may be kept on this device so they load faster."],
    });
    // no edition, no tile version: nothing said, never a placeholder
    expect(Object.keys(Object.fromEntries(sourcesVM({ edition: null, tiles: null }).licences.rows
      .filter((r) => r.details.length).map((r) => [r.k, 1])))).toEqual(["imagery"]);
  });

  it("carries no date and no freshness word — those are the More tab's, drawn once", () => {
    const vm = sourcesVM({ edition: null, tiles: null });
    const text = JSON.stringify(vm.licences.groups);
    expect([/\b20\d\d-\d\d-\d\d\b|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d+, 20\d\d\b/.test(text),
            /Up to date|[Oo]ut of date|Unknown|Newer data is available/.test(text)])
      .toEqual([false, false]);
  });

  it("(T43) credits every fish picture the app can show, once: the manifest's own lines (FISH_CREDITS), under \"Fish pictures\"", () => {
    const vm = sourcesVM({ edition: null, tiles: null });
    expect(vm.pictures.label).toBe("Fish pictures");
    expect(vm.pictures.lines).toBe(FISH_CREDITS);
    expect([vm.pictures.lines.length, vm.pictures.lines[0], vm.pictures.lines.at(-1)]).toEqual([40,
      "Arctic grayling — The Fishes of Alaska (1907), A. Hoen & Co. (Commons)",
      "Yellow perch — Freshwater Fisheries Society of BC (GoFishBC)"]);
  });

  it("the imagery credit is the map's own (Esri's required words, IMAGERY_CREDIT), never a second wording", () => {
    expect(sourcesVM({ edition: null, tiles: null }).licences.rows.find((r) => r.k === "imagery")!.wording)
      .toContain(IMAGERY_ATTRIBUTION);
  });
});

describe("freshness: each source against its own cadence (owner 2026-10-22)", () => {
  const H = 3_600_000, D = 24 * H;
  const at = (k: SourceDateKey, s: Partial<SourcesInput>, now: number) =>
    `${k} ${sourceFreshness(k, { sources: null, validUntil: null, tiles: null, feedFetchedAt: null, now, ...s }).label}`;
  const now = Date.parse("2026-10-22T18:00:00Z");

  it("ONE table names every feed's rule (core staleness.ts): gauges in hours, forecasts by working days (T347), sources " +
     "in days, the regulations and the map by their release", () => {
    expect(STALE_AFTER).toEqual({
      feed: { by: "age", ms: 2 * H }, feedCheck: { by: "age", ms: 30 * 60_000 }, forecast: { by: "weekdays" },
      // (T549 items 7, 10) checked once a day off season: the day's cadence plus 6 h (at exactly a day it flickered daily)
      dfo: { by: "age", ms: 30 * H }, fwa: { by: "dated" }, basemap: { by: "dated" },
      hydat: { by: "notice", ms: 548 * D },
      synopsis: { by: "release" }, tiles: { by: "release" },
      inseason: { by: "age", ms: 30 * H }, reading: { by: "age", ms: 6 * H }, weather: { by: "live" }, imagery: { by: "live" },
    });
  });

  it("the live feed: up to date through 2 h, likely out of date past it, unknown when never reached", () => {
    const fed = (ago: number) => at("feed", { feedFetchedAt: new Date(now - ago).toISOString() }, now);
    expect([fed(0), fed(2 * H), fed(2 * H + 60_000), fed(27 * H), at("feed", {}, now)]).toEqual([
      "feed Up to date", "feed Up to date", "feed Likely out of date", "feed Likely out of date", "feed Unknown"]);
  });

  it("(T68) forecasts: by their newest run's issue time, 36 h; none running is as fresh as the feed's check; the " +
     "Details page says each in its own words", () => {
    const fc = (s: Partial<SourcesInput>) => at("forecast", s, now);
    const iso = (ago: number) => new Date(now - ago).toISOString();
    expect([fc({ forecastIssuedAt: iso(36 * H) }), fc({ forecastIssuedAt: iso(36 * H + 60_000) }),
            fc({ forecastIssuedAt: null, feedFetchedAt: iso(H) }), fc({ forecastIssuedAt: null, feedFetchedAt: iso(3 * H) }),
            fc({ forecastIssuedAt: undefined, feedFetchedAt: iso(H) }), fc({})]).toEqual([
      "forecast Up to date", "forecast Likely out of date", "forecast Up to date", "forecast Likely out of date",
      "forecast Unknown", "forecast Unknown"]);
    const row = (s: Partial<SourcesInput>) => dataVM({ sources: null, validUntil: null, tiles: null, feedFetchedAt: null,
                                                      now, newRelease: null, ...s }).rows.find((r) => r.k === "forecast")!.when;
    expect([row({ forecastIssuedAt: iso(5 * H), feedFetchedAt: iso(H) }), row({ forecastIssuedAt: null, feedFetchedAt: iso(H) }),
            row({ feedFetchedAt: iso(H) }), row({})]).toEqual([
      "Issued 5h ago", "None running now", "No date recorded", "Not checked yet"]);
  });

  it("(T703) the Freshwater Atlas and the basemap give their date and no verdict: age alone never makes them out of date; HYDAT, " +
     "which the feed's notices cover, keeps its age line (548 days) as the fallback", () => {
    // at midnight UTC, so a date N days back is exactly N days old
    const midnight = Date.parse("2026-10-22T00:00:00Z");
    const day = (k: "fwa" | "basemap" | "hydat", days: number) =>
      at(k, { sources: { [k]: { date: new Date(midnight - days * D).toISOString().slice(0, 10) } } }, midnight);
    // the owner's phone, 2026-11-13: an atlas of Mar 26, 2024 was 2.6 years old and read "Likely out of date"
    expect([day("fwa", 0), day("fwa", 731), day("fwa", 3650), day("basemap", 366), day("basemap", 2000)]).toEqual([
      "fwa Date only", "fwa Date only", "fwa Date only", "basemap Date only", "basemap Date only"]);
    // no date recorded, or not a day: unknown — still never a verdict from age
    expect([at("fwa", {}, midnight), at("fwa", { sources: { fwa: { date: "July" } } }, midnight)])
      .toEqual(["fwa Unknown", "fwa Unknown"]);
    // a newer DATA RELEASE does not make the atlas stale either (no signal says a newer atlas exists)
    expect(at("fwa", { newRelease: "r-9", sources: { fwa: { date: "2024-03-26" } } }, midnight)).toBe("fwa Date only");
    expect(sourceFreshness("fwa", { sources: { fwa: { date: "2024-03-26" } }, validUntil: null, tiles: null, feedFetchedAt: null, now: midnight }).kind)
      .toBe("dated");
    expect([day("hydat", 548), day("hydat", 549)]).toEqual(["hydat Up to date", "hydat Likely out of date"]);
  });

  it("(T526, T549) DFO salmon: stale when not CHECKED for more than a day and 6 h (a daily check with margin) — by the " +
     "feed's checked time, never its content's date; no checked time is unknown", () => {
    const iso = (ago: number) => new Date(now - ago).toISOString();
    const dfo = (s: Partial<SourcesInput>) => at("dfo", s, now);
    // the release says DFO's content is 30 days old: that is not staleness
    const old = { sources: { dfo: { date: new Date(now - 30 * D).toISOString().slice(0, 10) } } };
    // 24 h 20 min: yesterday's daily check, read just before today's lands — fresh (it flickered stale every day)
    expect([dfo({ dfoCheckedAt: iso(24 * H + 20 * 60_000) }), dfo({ dfoCheckedAt: iso(30 * H) }), dfo({ dfoCheckedAt: iso(31 * H) }),
            dfo({ ...old, dfoCheckedAt: iso(H) }), dfo({ ...old }), dfo({ ...old, dfoCheckedAt: null }),
            dfo({ dfoCheckedAt: "not a time" })]).toEqual([
      "dfo Up to date", "dfo Up to date", "dfo Likely out of date", "dfo Up to date", "dfo Unknown", "dfo Unknown",
      "dfo Unknown"]);
    const row = (s: Partial<SourcesInput>) => dataVM({ sources: null, validUntil: null, tiles: null, feedFetchedAt: null,
                                                      now, newRelease: null, ...s }).rows.find((r) => r.k === "dfo")!.when;
    expect([row({ dfoCheckedAt: iso(5 * H) }), row({ ...old })]).toEqual(["5h ago", "Not checked yet"]);
  });

  describe("HYDAT: the feed's maintenance notice decides, its age only when no notice word reaches the app " +
           "(owner 2026-10-22 late)", () => {
    const DUE = { kind: "hydat", since: "2026-10-22T21:00:00Z", current: "20260717", latest: "20261020",
                  action: "scripts/update-hydat.sh" };
    const ROSTER = { kind: "roster", since: "2026-10-22T21:00:00Z", current: "bc_hydrometric_stations.json",   // only its KIND matters here (core reads no repo files)
                     latest: "+08NM139", action: "rm …" };
    const CHECKED = { release: "20260717", latest: "20260717", stale: false };

    it("reads the index: a hydat notice is due; a checked run with none is clear AS OF the newest HYDAT listed (an " +
       "ISO day); an older index or an unchecked run says nothing", () => {
      expect([
        hydatNotice(null),
        hydatNotice(undefined),
        // an index from before `maintenance`: the age rule
        hydatNotice({ hydat: { release: "20250101", latest: "20260717", stale: true } }),
        hydatNotice({ maintenance: [DUE], hydat: { release: "20260717", latest: "20261020", stale: true } }),
        // the listing failed this run, but the publisher kept the notice: still due
        hydatNotice({ maintenance: [DUE], hydat: { release: "20260717", latest: null, stale: false } }),
        hydatNotice({ maintenance: [ROSTER], hydat: CHECKED }),
        hydatNotice({ maintenance: [], hydat: CHECKED }),
        // the listing could not be read and nothing was due before: not checked, the age rule
        hydatNotice({ maintenance: [], hydat: { release: "20260717", latest: null, stale: false } }),
        // no envelope in use: nothing to compare
        hydatNotice({ maintenance: [], hydat: { release: null, latest: "20260717", stale: false } }),
        // a `latest` that is no day: no word
        hydatNotice({ maintenance: [], hydat: { release: "20260717", latest: "July", stale: false } }),
        hydatNotice({ maintenance: [] }),
      ]).toEqual([null, null, null, "due", "due", { current: "2026-07-17", feed: "2026-07-17" },
                  { current: "2026-07-17", feed: "2026-07-17" }, null, null, null, null]);
    });

    it("current ONLY when the feed is clear AND the app's release carries that same HYDAT; clear but the release " +
       "older: the app's data has not caught up; due: newer release out; no word or no release date: the age line",
       () => {
      const midnight = Date.parse("2026-10-22T00:00:00Z");
      const day = (days: number) => new Date(midnight - days * D).toISOString().slice(0, 10);
      const one = (date: string | null, n: HydatNotice | null | undefined) =>
        sourceFreshness("hydat", { validUntil: null, tiles: null, feedFetchedAt: null, now: midnight,
                                   sources: date === null ? {} : { hydat: { date } }, hydatNotice: n });
      expect([
        one(day(10), "due"),
        one(day(1000), "due"),
        // the feed is clear and the release measured against the same HYDAT: up to date, however old
        one(day(10), { current: day(10) }),
        one(day(1000), { current: day(1000) }),
        // MUTATION PIN: the feed caught up (owner ran update-hydat.sh) but the data release has not shipped yet
        one(day(10), { current: day(5) }),
        one(day(1000), { current: day(5) }),
        // clear, but the release states no HYDAT date: the age line (no age: unknown)
        one(null, { current: day(5) }),
        // no word (an old index): the age line
        one(day(10), null),
        one(day(548), undefined),
        one(day(549), undefined),
      ]).toEqual([
        { kind: "stale", label: "Newer data is available" },
        { kind: "stale", label: "Newer data is available" },
        { kind: "fresh", label: "Up to date" },
        { kind: "fresh", label: "Up to date" },
        { kind: "stale", label: "Newer data is available" },
        { kind: "stale", label: "Newer data is available" },
        { kind: "unknown", label: "Unknown" },
        { kind: "fresh", label: "Up to date" },
        { kind: "fresh", label: "Up to date" },
        { kind: "stale", label: "Likely out of date" },
      ]);
    });

    it("the More tab's HYDAT row, whole: the release's date, and the notice's state", () => {
      const row = (n: HydatNotice | null) => dataVM({
        sources: { hydat: { date: "2026-07-17" } }, validUntil: null, tiles: null, feedFetchedAt: null, now,
        hydatNotice: n, newRelease: null,
      }).rows.find((r) => r.k === "hydat")!;
      expect([row("due"), row({ current: "2026-07-17" }), row({ current: "2026-10-20" }), row(null)]
        .map((r) => `${r.shown} | ${r.label}`)).toEqual([
        "Jul 17, 2026 · Newer data is available | Past gauge records: Jul 17, 2026. Newer data is available.",
        "Jul 17, 2026 | Past gauge records: Jul 17, 2026. Up to date.",
        "Jul 17, 2026 · Newer data is available | Past gauge records: Jul 17, 2026. Newer data is available.",
        "Jul 17, 2026 | Past gauge records: Jul 17, 2026. Up to date.",
      ]);
    });

    it("(T633 item 5) the feed ranking on another HYDAT than the release's chart bands is said, whichever is newer",
       () => {
      const hy = (date: string, n: HydatNotice) =>
        sourceFreshness("hydat", { sources: { hydat: { date } }, validUntil: null, tiles: null, feedFetchedAt: null, now,
                                   hydatNotice: n });
      expect([
        hy("2026-07-17", { current: "2026-10-20", feed: "2026-10-20" }),   // the feed re-ranked, the release has not shipped
        hy("2026-10-20", { current: "2026-10-20", feed: "2026-07-17" }),   // the release is newer than the feed's clim.json
        hy("2026-10-20", { current: "2026-10-20", feed: "2026-10-20" }),   // one HYDAT: up to date
        hy("2026-07-17", { current: "2026-10-20" }),                       // an index naming no release: as before
      ]).toEqual([
        { kind: "stale", label: "Gauge comparisons use a different HYDAT version" },
        { kind: "stale", label: "Gauge comparisons use a different HYDAT version" },
        { kind: "fresh", label: "Up to date" },
        { kind: "stale", label: "Newer data is available" },
      ]);
    });

    it("a newer DATA release does not touch the HYDAT line: it is not release-ruled", () => {
      expect(sourceFreshness("hydat", { sources: { hydat: { date: "2026-07-17" } }, validUntil: null, tiles: null,
                                        feedFetchedAt: null, now, newRelease: "r-new",
                                        hydatNotice: { current: "2026-07-17" } }))
        .toEqual({ kind: "fresh", label: "Up to date" });
    });
  });

  it("the regulations: in force THROUGH their last day on the reader's calendar, OUT of date the day after, unknown " +
     "with no last day — and likely out of date once a newer release is known", () => {
    const last = "2027-03-31";
    // local times: the release's last day is a B.C. calendar day, not a UTC one (UTC midnight is 5 pm on Mar 31 here)
    expect([at("synopsis", { validUntil: last }, new Date(2027, 2, 31, 23, 59).getTime()),
            at("synopsis", { validUntil: last }, new Date(2027, 3, 1, 0, 0).getTime()),
            at("synopsis", { validUntil: null }, now),
            at("synopsis", { validUntil: "soon" }, now),
            at("synopsis", { validUntil: last, newRelease: "r-new" }, now),
            at("synopsis", { validUntil: null, newRelease: "r-new" }, now)])
      .toEqual(["synopsis Up to date", "synopsis Out of date", "synopsis Unknown", "synopsis Unknown",
                "synopsis Likely out of date", "synopsis Likely out of date"]);
  });

  it("ONE lapse rule (regsLapsed) and its one sentence (regsLapsedNote): none without a stamp or before the day after", () => {
    const last = "2027-03-31";
    const eve = new Date(2027, 2, 31, 23, 59).getTime(), next = new Date(2027, 3, 1, 0, 0).getTime();
    expect([regsLapsed(last, eve), regsLapsed(last, next), regsLapsed(null, next), regsLapsed(undefined, next),
            regsLapsed("2027-3-31", next)]).toEqual([false, true, false, false, false]);
    expect([regsLapsedNote(last, eve), regsLapsedNote(last, next), regsLapsedNote(null, next)]).toEqual([
      null,
      "Out of date: these regulations were valid to Mar 31, 2027. Check the current B.C. Synopsis and the Province's " +
        "notices before you fish.",
      null]);
  });

  it("(T1652) the map's warning follows the same lapse rule, and links the Province's page", () => {
    const last = "2027-03-31";
    const eve = new Date(2027, 2, 31, 23, 59).getTime(), next = new Date(2027, 3, 1, 0, 0).getTime();
    expect([regsLapsedMap(last, eve), regsLapsedMap(null, next), regsLapsedMap(undefined, next)]).toEqual([null, null, null]);
    expect(regsLapsedMap(last, next)).toEqual({
      line: "Out of date: these rules were valid to Mar 31, 2027.",
      link: "Check the Province's rules",
      aloud: "Out of date: these rules were valid to Mar 31, 2027. Check the Province's rules.",
      url: "https://www2.gov.bc.ca/gov/content/sports-culture/recreation/fishing-hunting/fishing/fishing-regulations",
    });
  });

  it("the map tiles by the proven pair and the release; the in-season feed by its fetchedAt (T548); weather and " +
     "imagery live", () => {
    const iso = (ago: number) => new Date(now - ago).toISOString();
    expect([at("tiles", { tilesPaired: true }, now), at("tiles", { tilesPaired: false }, now),
            at("tiles", { tilesPaired: null }, now), at("tiles", { tilesPaired: true, newRelease: "r-new" }, now),
            at("inseason", {}, now), at("inseason", { inseasonFetchedAt: iso(30 * H) }, now),
            at("inseason", { inseasonFetchedAt: iso(31 * H) }, now), at("weather", {}, now), at("imagery", {}, now)])
      .toEqual(["tiles Up to date", "tiles Likely out of date", "tiles Unknown", "tiles Likely out of date",
                "inseason Unknown", "inseason Up to date", "inseason Likely out of date", "weather Live", "imagery Live"]);
  });

  it("MUTATION PIN: the gauges and the regulations do not share one line — a feed past its hours is stale while the " +
     "regulations and the map, months into their release, are not; a newer release dates them while the feed is fresh", () => {
    expect([STALE_AFTER.feed.by, STALE_AFTER.synopsis.by, STALE_AFTER.tiles.by]).toEqual(["age", "release", "release"]);
    expect(STALE_AFTER.forecast.by).toBe("weekdays");
    // the printing 19 months old, the edition still in force, the pair proven: only the gauge feed's 2 h has passed
    const release = { validUntil: "2027-03-31", tilesPaired: true, sources: { synopsis: { date: "2025-03-20" } } };
    const gaugeOld = { ...release, feedFetchedAt: new Date(now - 2 * H - 60_000).toISOString() };
    expect([at("feed", gaugeOld, now), at("synopsis", gaugeOld, now), at("tiles", gaugeOld, now)])
      .toEqual(["feed Likely out of date", "synopsis Up to date", "tiles Up to date"]);
    const releaseNew = { ...release, newRelease: "r-new", feedFetchedAt: new Date(now - 60_000).toISOString() };
    expect([at("feed", releaseNew, now), at("synopsis", releaseNew, now), at("tiles", releaseNew, now)])
      .toEqual(["feed Up to date", "synopsis Likely out of date", "tiles Likely out of date"]);
  });
});

describe("contact", () => {
  // (T860, owner 2026-11-18) the intro names the report form beside the email, in words (the row is on the same page);
  // "Email me" only where there is an address to email
  const TAIL = "A water's regulations have their own Report a problem link, which names the water for you.";
  const INTRO = "Questions, corrections and ideas are welcome. I read every message. Email me, or send a note from the app "
    + `with Report a problem. ${TAIL}`;
  const NO_EMAIL = "Questions, corrections and ideas are welcome. I read every message. Send a note from the app with "
    + `Report a problem. ${TAIL}`;

  it("is a placeholder until the owner supplies one, and then says nothing of email", () => {
    expect(contactVM(null)).toEqual({ kind: "none", intro: NO_EMAIL,
      text: "Contact details are coming soon. Until then, use Report a problem to share a note from your device." });
    expect(contactVM("  ").kind).toBe("none");
    expect(contactVM("not an address").kind).toBe("none");
  });

  it("reads an email address or a web link from the one config value: only an address says \"Email me\"", () => {
    expect(contactVM("hello@example.org")).toEqual({ kind: "email", intro: INTRO,
      label: "Email", value: "hello@example.org", url: "mailto:hello@example.org" });
    expect(contactVM("https://example.org/contact")).toEqual({ kind: "link", intro: NO_EMAIL,
      label: "Website", value: "https://example.org/contact", url: "https://example.org/contact" });
  });
});

describe("report a problem", () => {
  const d: Diagnostics = {
    appBuild: "1.2.0 (34)", platform: "android 15", release: "r-6960fe8201e3", tiles: "d768d6e135e62b99.c9f9604f12bf",
    where: { screen: "water · regs", tab: "Gear", place: "Vedder River", water: "356308001", part: 2, section: 812345,
             day: "Tue, Oct 21" },
    errors: ["18:02 map: style failed", "18:03 regs store: fetch failed"],
  };

  it("lists the place the reader was in, one line each", () => {
    expect(whereLines(d.where)).toEqual(["Screen: water · regs", "Tab: Gear", "Water: Vedder River (356308001)",
                                         "Part: 2", "Section: 812345", "Day: Tue, Oct 21"]);
    // (T352) the section handle is sent with this row, so it is listed
    expect(whereLines({ section: 812345 })).toEqual(["Section: 812345"]);
    expect(whereLines({ mode: "salmon" })).toEqual(["Map colours: Salmon"]);
    expect(whereLines({ screen: "map" })).toEqual(["Screen: map"]);
    expect(whereLines({ part: 0 })).toEqual(["Part: 0"]);
    expect(whereLines({ part: 1, partLabel: "Mouth → Slesse Creek" })).toEqual(["Part: 1 (Mouth → Slesse Creek)"]);
    expect(whereLines({ part: null, partLabel: "Whole water" })).toEqual(["Part: (Whole water)"]);
    // (T1926) a stream with no name: its link is listed and sent with "Where you were"; the line tapped on this device never is
    const creek = { place: "Unnamed stream", link: "https://canifishthis.ca/?blk=777&m=1500", tapped: 9 };
    expect(whereLines(creek)).toEqual(["Water: Unnamed stream", "Place: https://canifishthis.ca/?blk=777&m=1500"]);
    const sent = (where: boolean) => reportPayload({ id: "r", created: "2026-12-25T20:00:00.000Z", reason: "bug", what: "x", email: "",
      diagnostics: { appBuild: null, env: null, platform: null, release: null, tiles: null, where: creek, errors: [] }, on: { where } }).context;
    expect([sent(true), sent(false)]).toEqual([{ place: "Unnamed stream", partLabel: "https://canifishthis.ca/?blk=777&m=1500" }, {}]);
    expect(whereLines({})).toEqual([]);
  });

  it("shows every diagnostic it would send, and drops the empty ones", () => {
    expect(diagnosticRows(d).map((r) => [r.k, r.label, r.lines.length])).toEqual([
      ["app", "App version", 1], ["platform", "Platform", 1], ["release", "Data release", 1], ["tiles", "Map tiles", 1],
      ["where", "Where you were", 6], ["errors", "Recent errors", 2]]);
    // (T352) the map and the install id, each a row of its own, every line exactly what is sent
    const m = diagnosticRows({ ...d, map: { layer: "conditions flow · satellite", horizon: "change", zoom: 11.26, lat: 49.0951, lon: -121.95 },
                               install: "0123456789abcdef" });
    expect(m.map((r) => r.k)).toEqual(["app", "platform", "release", "tiles", "where", "map", "install", "errors"]);
    expect(m.find((r) => r.k === "map")).toEqual({ k: "map", label: "Map view", lines: [
      "Layer: conditions flow · satellite", "Forecast: expected change", "Zoom: 11.3", "Map centre: 49.095, -121.95"] });
    expect(m.find((r) => r.k === "install")).toEqual({ k: "install", label: "Install id",
                                                       lines: ["0123456789abcdef (random, made on this device)"] });
    expect(diagnosticRows({ ...d, map: { horizon: 0 } }).find((r) => r.k === "map")!.lines).toEqual(["Forecast: now"]);
    expect(diagnosticRows({ ...d, map: { horizon: 5, lat: 49, lon: null } }).find((r) => r.k === "map")!.lines).toEqual(["Forecast: +5 days"]);
    expect(diagnosticRows({ ...d, release: null, errors: [] }).map((r) => r.k)).toEqual(["app", "platform", "tiles", "where"]);
  });

  it("composes exactly what the reader wrote and the rows they left on", () => {
    expect(reportMessage("  The closure is wrong.  ", d, { errors: false, tiles: false })).toEqual({
      subject: "Can I Fish This? problem report: Vedder River · Gear",
      body: "The closure is wrong.\n\n--\nApp version: 1.2.0 (34)\nPlatform: android 15\nData release: r-6960fe8201e3\n"
        + "Where you were:\n  Screen: water · regs\n  Tab: Gear\n  Water: Vedder River (356308001)\n  Part: 2\n"
        + "  Section: 812345\n  Day: Tue, Oct 21",
    });
  });

  it("with every row off, sends the words alone under a plain subject", () => {
    const off = { app: false, platform: false, release: false, tiles: false, where: false, errors: false };
    expect(reportMessage("Typo on the About page.", d, off)).toEqual({
      subject: "Can I Fish This? problem report", body: "Typo on the About page." });
  });

  it("encodes a mailto the way mail apps read it", () => {
    expect(mailtoUrl("hello@example.org", { subject: "A & B", body: "line 1\nline 2" }))
      .toBe("mailto:hello@example.org?subject=A%20%26%20B&body=line%201%0D%0Aline%202");
  });
});

describe("report a problem, sent (T237)", () => {
  const d: Diagnostics = {
    appBuild: "0.1.0 (build 1)", env: "staging", platform: "web", release: "r-0fa7927b16e5",
    tiles: "10cbcb72e9f907cf.edc12ab96087",
    where: { screen: "water · regulations", place: "Vedder River", water: "356308001", part: 2, partLabel: "Mouth → X",
             section: 812345, day: "Today, Oct 21", mode: "salmon" },
    map: { layer: "regulations · map", horizon: 3, zoom: 9.437, lat: 49.12345, lon: -121.95678 },
    install: "0123456789abcdef",
    errors: ["e1", "e2"],
  };
  const base = { id: "abc", created: "2026-10-28T20:00:00.000Z", reason: "rule" as const, what: "  Wrong closure. ",
                 email: "", diagnostics: d };

  it("sends every field of every row left on — the section handle with Where, the environment with App version", () => {
    expect(reportPayload({ ...base, on: {} })).toEqual({
      format: "report/2", id: "abc", created: "2026-10-28T20:00:00.000Z", reason: "rule", text: "Wrong closure.",
      email: null, contact: false,
      context: { screen: "water · regulations", place: "Vedder River", water: "356308001", part: 2, partLabel: "Mouth → X",
                 section: 812345, day: "Today, Oct 21", mode: "salmon", app: "0.1.0 (build 1)", env: "staging",
                 layer: "regulations · map", horizon: "3", zoom: 9.4, lat: 49.123, lon: -121.957, install: "0123456789abcdef",
                 platform: "web", release: "r-0fa7927b16e5", tiles: "10cbcb72e9f907cf.edc12ab96087", errors: ["e1", "e2"] },
    });
  });

  it("sends NO field of a row the reader switched off (the payload is pinned whole)", () => {
    const all = { app: false, platform: false, release: false, tiles: false, where: false, map: false, install: false, errors: false };
    expect(reportPayload({ ...base, on: all }).context).toEqual({});
    const noWhere = reportPayload({ ...base, on: { where: false, errors: false, map: false, install: false } });
    expect(noWhere.context).toEqual({ app: "0.1.0 (build 1)", env: "staging", platform: "web", release: "r-0fa7927b16e5",
                                      tiles: "10cbcb72e9f907cf.edc12ab96087" });
    expect(JSON.stringify(noWhere)).not.toMatch(/812345|356308001|Vedder/);
    expect(reportPayload({ ...base, on: { app: false } }).context.env).toBeUndefined();
  });

  it("keeps a well-formed email, drops a malformed one, and says why", () => {
    expect(reportPayload({ ...base, email: " a@b.ca ", on: {} }).email).toBe("a@b.ca");
    expect(reportPayload({ ...base, email: "nope", on: {} }).email).toBeNull();
    // (owner 2026-10-29) "You may contact me" holds only with a usable email
    expect(reportPayload({ ...base, email: "a@b.ca", contact: true, on: {} }).contact).toBe(true);
    expect(reportPayload({ ...base, email: "a@b.ca", on: {} }).contact).toBe(false);
    expect(reportPayload({ ...base, email: "nope", contact: true, on: {} }).contact).toBe(false);
    expect(reportPayload({ ...base, email: "", contact: true, on: {} }).contact).toBe(false);
    expect(MENU_WORDS.report.privacy).toBe("I use your report only to fix the app's data. Your report has what you wrote and "
      + "the details you left on. If you give an email, I use it only to reply, and only if you tick "
      + "‘You may contact me’.");
    // (T1343, owner 2026-12-04 "A: 'The server'") the app could not reach it; "my server" sat beside the angler's "me"
    expect(MENU_WORDS.report.queuedRetry).toBe("The app could not reach the server. Your report is saved on this device and "
      + "will be sent automatically.");
    // (T1926, owner 2026-12-25 "We want it to store until back in service") nothing was stored: never "saved on this device"
    expect(MENU_WORDS.report.queuedOpen).toBe("Your report is not sent yet. Keep the app open until you are back online.");
    expect(emailProblem("")).toBeNull();
    expect(emailProblem("a@b.ca")).toBeNull();
    expect(emailProblem("a b@c.ca")).toBe("That does not look like an email address.");
    expect(emailProblem("a@b")).toBe("That does not look like an email address.");
  });

  it("caps the text and the error lines", () => {
    const p = reportPayload({ ...base, what: "x".repeat(5000), diagnostics: { ...d, errors: Array.from({ length: 30 }, (_, i) => `e${i}`) }, on: {} });
    expect(p.text.length).toBe(4000);
    expect(p.context.errors).toHaveLength(20);
    expect(p.context.errors![19]).toBe("e29");
  });

  it("lists the reasons in the form's order, each worded", () => {
    expect(REPORT_REASONS.map((r) => MENU_WORDS.report.reasons[r]))
      .toEqual(["Wrong rule", "Wrong place on the map", "Missing water", "Wrong name", "App bug", "Feature request",
               "Something else"]);
  });

  it("shows the environment on the App version row", () => {
    expect(diagnosticRows(d)[0]).toEqual({ k: "app", label: "App version", lines: ["0.1.0 (build 1)", "Data: staging"] });
  });
});

describe("report a problem, from a regulations tab", () => {
  const header = { name: "Vedder River", dayWord: "Today", date: "Oct 21",
                   place: { full: "Vedder Crossing → Fraser River", short: "→ Fraser" },
                   tabs: [{ tab: "keep", label: "Keep" }, { tab: "gear", label: "Gear" },
                          { tab: "methods", label: "Methods" }, { tab: "licence", label: "Licence" }] } as const;

  it("prefills the water, the part, the day and the tab, in the tab's own words", () => {
    expect(regsReportWhere({ target: { kind: "part", item: "356308001", partIx: 2 }, header }, "gear")).toEqual({
      screen: "water · regulations", tab: "Gear", place: "Vedder River", water: "356308001", part: 2,
      partLabel: "Vedder Crossing → Fraser River", section: null, day: "Today, Oct 21" });
  });

  it("(T1364) a water's Facts names the Facts tab, and never a section id", () => {
    const w = waterReportWhere({ view: "info", water: "356308001", place: "Vedder River" });
    expect(w).toEqual({ screen: "water · info", tab: "Facts", section: null, water: "356308001", place: "Vedder River" });
    expect(whereLines(w)).toEqual(["Screen: water · info", "Tab: Facts", "Water: Vedder River (356308001)"]);
  });

  it("(T569) a water's Conditions names the gauge, quantity, span and feed, and never a section id", () => {
    const w = waterReportWhere({ view: "conditions", water: "356308001", place: "Vedder River", part: 2,
                                 partLabel: "Vedder Crossing → Fraser River", day: "Nov 10", station: "08MH001",
                                 quantity: "Flow", span: "Last 72 hours", feed: "2026-11-10T18:05:00.000Z" });
    expect(w).toEqual({ screen: "water · conditions", tab: "Conditions", section: null, water: "356308001", place: "Vedder River",
                        part: 2, partLabel: "Vedder Crossing → Fraser River", day: "Nov 10", station: "08MH001", quantity: "Flow",
                        span: "Last 72 hours", feed: "2026-11-10T18:05:00.000Z" });
    expect(whereLines(w)).toEqual([
      "Screen: water · conditions", "Tab: Conditions", "Water: Vedder River (356308001)",
      "Part: 2 (Vedder Crossing → Fraser River)", "Day: Nov 10", "Gauge: 08MH001", "Quantity: Flow",
      "Chart span: Last 72 hours", "Gauge feed: 2026-11-10T18:05:00.000Z"]);
    const p = reportPayload({ id: "fedcba9876543210", created: "2026-11-10T18:06:00.000Z", reason: "bug", what: "The chart is wrong.",
                              email: "", diagnostics: { appBuild: "0.6.0 (60)", platform: "android 34", release: "r-1", tiles: null,
                                                         where: w, errors: [] }, on: {} });
    expect(p.context).toEqual({ screen: "water · conditions", tab: "Conditions", place: "Vedder River", water: "356308001", part: 2,
      partLabel: "Vedder Crossing → Fraser River", day: "Nov 10", station: "08MH001", quantity: "Flow", span: "Last 72 hours",
      feed: "2026-11-10T18:05:00.000Z", app: "0.6.0 (60)", platform: "android 34", release: "r-1" });
    // switched off with "Where you were", none of it is sent
    expect(reportPayload({ id: "fedcba9876543210", created: "2026-11-10T18:06:00.000Z", reason: "bug", what: "x", email: "",
                           diagnostics: { appBuild: null, platform: null, release: null, tiles: null, where: w, errors: [] },
                           on: { where: false } }).context).toEqual({});
  });

  it("names the section of an unnamed tap, and a tab the header does not list by its key", () => {
    expect(regsReportWhere({ target: { kind: "section", handle: 812345 }, header: { ...header, tabs: [], place: null } },
                           "licence"))
      .toEqual({ screen: "water · regulations", tab: "licence", place: "Vedder River", water: null, part: null,
                 partLabel: null, section: 812345, day: "Today, Oct 21" });
  });

  it("names no tab for the page-foot link: the whole page is the subject (T41 Q3 review: the foot is only reached on Licence)", () => {
    const w = regsReportWhere({ target: { kind: "part", item: "356308001", partIx: 2 }, header }, null);
    expect(w).toEqual({ screen: "water · regulations", tab: null, place: "Vedder River", water: "356308001", part: 2,
                        partLabel: "Vedder Crossing → Fraser River", section: null, day: "Today, Oct 21" });
    expect(whereLines(w).some((l) => l.startsWith("Tab:"))).toBe(false);
    const d = { appBuild: null, platform: null, release: null, tiles: null, where: w, errors: [] };
    expect(reportMessage("x", d, {}).subject).toBe("Can I Fish This? problem report: Vedder River");
  });

  it("words the link at the foot of the Regulations page", () => {
    expect(MENU_WORDS.report.fromRegs).toBe("Report a problem with this page");
  });
});

