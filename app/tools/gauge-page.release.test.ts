/**
 * (T1194, acceptance 1, 2, 9) THE GAUGE PAGE ON THE LIVE RELEASE: every drawn gauge (a `gauge` row with a point) has a page of
 * its own station, the 11 tidal ones say so and the water-less ones serve nothing, and the counts are PINNED, so a re-cut that
 * loses a gauge, a page or a tidal flag is a red test (re-pin them, reading the list, when a release moves them on purpose).
 */
import { describe, expect, it } from "vitest";
import { readGaugePage, readGaugeRows } from "@app/data/release";
import { gaugeNotes, servedItems } from "@app/core";
import { speakerFor, speaks, type SectionId } from "@app/data";
import { makeReleaseSource } from "@app/data/release";
import { openRegsStore } from "@app/data/regs";
import { frameSection } from "../packages/ui/src/frameView";
import { gaugeHomeOf } from "../packages/ui/src/gaugeHome";
import { openGaugeHome } from "../packages/ui/src/openWater";
import { HOME, reduce, waterFrame } from "../packages/ui/src/route";
import { gaugeGeoJSON } from "../packages/ui/src/gaugePoints";
import { queryGauge, type GaugeFeature } from "../packages/map/src/gauge-hit";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { liveReleaseAt, openReleaseDir } from "../conformance/src/fixtureRelease";

const at = liveReleaseAt();

it(`T1194 gauge pages on the live release${at.dir ? "" : ` — SKIPPED: ${at.reason}`}`, () => {
  if (!at.dir) console.warn(`T1194 gauge pages skipped: ${at.reason}`);
});

/**
 * THE ROSTERS AT THE 0.10.0 CUT (release r-71d09ad82e81), re-measured: 430 gauges are drawn (a release row with a point AND in the
 * feed's index of 434: the index is live data, so the 430 itself is measured against it by hand, not pinned here), of which 8
 * served no water (3 since T1858). Those and the 11 tidal ones (T1959) are named and pinned below.
 */
/** (T1858, r-fe932c00c8d0) Kootenay's two (08NH064, 08NH067), Babine's (08EC003) and Williston's (07EF002, 07EF003) stand on
 *  the part of their lake they are in, so they serve waters now: 3 are left */
const WATERLESS = ["08EC014", "08HB087", "08JB002"];
/** measured over the frozen index (see the block below); re-pin, reading the list, when the fixture or the release moves them on purpose */
const DRAWN_FLOW_ON_FROZEN_INDEX = 422;
const NAMED_IN_INDEX: string[] = ["08EC014", "08HB083", "08HB087", "08HD022", "08HD024", "08JB002", "08MH024", "08MH028", "08MH032", "08MH035", "08MH044", "08MH053", "08MH126"];
/** (T1686, T1959) the lower Fraser's seven, and four at the sea on Vancouver Island: 08HB087 stands IN the sea (Comox Harbour), on no water */
const TIDAL = ["08HB083", "08HB087", "08HD022", "08HD024", "08MH024", "08MH028", "08MH032", "08MH035", "08MH044", "08MH053", "08MH126"];

describe.skipIf(!at.dir)("(T1194) a page for every drawn gauge", () => {
  it("every drawn gauge opens its own station; the counts hold; the tidal say the tide on Level; the water-less serve nothing", async () => {
    const loader = openReleaseDir(at.dir!);
    const rows = (await readGaugeRows(loader))!;
    const pointed = rows.gauges.filter((g) => g.lat !== null && g.lon !== null);
    const served = new Set(rows.serves.map((x) => x.station));
    // the water-less drawn gauges still have a release row with a point and serve nothing; every other pointed gauge named here serves a water
    expect(pointed.filter((g) => WATERLESS.includes(g.station)).map((g) => g.station).sort()).toEqual(WATERLESS);
    expect(WATERLESS.filter((st) => served.has(st))).toEqual([]);
    const tidalRows = await (await loader.db("conditions")).all("SELECT station FROM gauge WHERE tidal = 1 AND lon IS NOT NULL AND lat IS NOT NULL ORDER BY station");
    expect(tidalRows.map((r) => String(r.station))).toEqual(TIDAL);
    expect(TIDAL.filter((st) => !served.has(st))).toEqual(["08HB087"]);   // every other tidal gauge serves waters
    // a page's waters are the waters the ALL-STATION reader says that station serves (two independent paths over the same release): a
    // spread of every pointed gauge. A page that named another station's waters, or lost one, fails here
    const bad: string[] = [];
    for (const g of pointed.filter((_, i) => i % 20 === 0)) {
      const p = await readGaugePage(loader, g.station);
      const want = [...servedItems(rows, g.station)].sort();
      if (!p || p.name !== g.name || JSON.stringify(p.serves.map((w) => w.item).sort()) !== JSON.stringify(want)) bad.push(g.station);
    }
    expect(bad).toEqual([]);
    for (const s of TIDAL) {
      const p = (await readGaugePage(loader, s))!;
      expect(p.tidal, s).toBe(true);
      expect(gaugeNotes(p, "level"), s).toHaveLength(1);
      expect(gaugeNotes(p, "discharge"), s).toEqual([]);          // the tide is a Level note only
    }
    for (const s of WATERLESS) expect((await readGaugePage(loader, s))!.serves, s).toEqual([]);
    expect(await readGaugePage(loader, "ZZZZZZZ")).toBeNull();
  }, 300_000);
});

/**
 * THE DOTS, AND THE TAP PATH (review 2026-11-27): the map's own dots (`gaugeGeoJSON`, the release's points over the feed's index) and the
 * tap's own question (`queryGauge`, the rule both engines run) — each of the gauges named above (the 11
 * tidal, the 3 water-less, one of them both) is DRAWN, and a tap on its dot opens
 * THAT station. The feed's index is the publisher's own, frozen
 * (conformance/src/fixtures/live: 2026-10-23, 432 stations): the live index of the day is not a test input, so the ticket's 430 (release
 * rows with a point that the 2026-10-28 index holds) is not re-measured here; the count over THIS frozen index is pinned instead.
 */
const INDEX = JSON.parse(readFileSync(join(__dirname, "../conformance/src/fixtures/live/feed-index-2026-10-23T0350Z.json"), "utf8"));
describe.skipIf(!at.dir)("(T1194) every dot, through the tap path", () => {
  it("the drawn dots are pinned; each tidal and water-less gauge in the index is one of them, and a tap on its dot opens that station", async () => {
    const loader = openReleaseDir(at.dir!);
    const rows = (await readGaugeRows(loader))!;
    const points = rows.gauges.filter((g) => g.lat !== null && g.lon !== null).map((g) => ({ station: g.station, name: g.name, lon: g.lon!, lat: g.lat!, mag: null }));
    const fc = JSON.parse(gaugeGeoJSON(points, INDEX, "flow", 0)!) as { features: (GaugeFeature & { geometry: { coordinates: [number, number] } })[] };
    const drawn = fc.features.map((f) => String(f.properties!.station));
    expect(new Set(drawn).size).toBe(drawn.length);
    expect(drawn.length).toBe(DRAWN_FLOW_ON_FROZEN_INDEX);
    const named = [...new Set([...TIDAL, ...WATERLESS])].filter((st) => INDEX.stations[st]);
    expect(named.sort()).toEqual(NAMED_IN_INDEX);
    for (const st of named) {
      const f = fc.features.find((x) => x.properties!.station === st);
      if (!f) continue;                                       // quiet in Flow (a level-only gauge): drawn under Level, checked below
      // the tap path: a fake screen with this dot at its place, the real hit rule
      const [lon, lat] = f.geometry.coordinates;
      const at2: [number, number] = [lon, lat];
      expect(await queryGauge((box, layer) => (layer === "gauge-dot" && box[0][0] <= 100 && box[1][0] >= 100 && box[0][1] <= 100 && box[1][1] >= 100 ? [f] : []), 100, 100, at2), st).toBe(st);
    }
    const level = JSON.parse(gaugeGeoJSON(points, INDEX, "level", 0)!) as { features: GaugeFeature[] };
    const drawnAny = new Set([...drawn, ...level.features.map((x) => String(x.properties!.station))]);
    expect(named.filter((st) => !drawnAny.has(st))).toEqual([]);          // every one of them has a dot under Flow or Level
  }, 300_000);
});

/**
 * (T1683) EVERY GAUGE OPENS ITS OWN STRETCH. 127 of the gauges on a river of several stretches opened the river's first one, and on 21
 * of them that page said open where the river at the gauge was closed. The card opened is about the section the gauge stands on, in the
 * part that holds it, and lists the gauge. The few no card of their own section lists stay on their own page: named here.
 */
const NO_CARD = ["07FC008", "08GC006", "08GC007", "08HDX05", "08MH029", "08MH032", "08ND017", "08NH067", "08NK031"];   // (T1858) 08NH067: the second gauge of Kootenay Lake's Main Body
describe.skipIf(!at.dir)("(T1683) every gauge on a water opens the stretch it stands on", () => {
  it("its card is that section's and lists it; the ones no card lists keep their own page", async () => {
    const loader = openReleaseDir(at.dir!), source = makeReleaseSource(loader), store = await openRegsStore(loader);
    const home = gaugeHomeOf(loader, source);
    const stands = await (await loader.db("conditions")).all("SELECT station, item_id, sid FROM gauge WHERE sid IS NOT NULL AND item_id <> '' ORDER BY station");
    const own: string[] = [], wrong: string[] = [];
    for (const g of stands) {
      const station = String(g.station), sid = Number(g.sid), h = await home(station);
      // (T1922) the Sumas at Huntingdon stands outside B.C.: no water here
      if (!h) { own.push(station); continue; }
      const r = reduce(HOME, openGaugeHome(h)), f = waterFrame(r);
      if (!f) { own.push(station); continue; }
      const ord = (await store.itemOrd(h.item))!, nav = await store.navRows(ord);
      const section = frameSection(f, f.part, nav);
      const holds = nav.sections.some((s) => s.sid === sid && s.partIx === f.part);
      const panel = (await source.panelsFor([sid as SectionId])).get(sid as SectionId), lake = (await source.lakeStationsFor([sid as SectionId])).get(sid as SectionId);
      if (section !== sid || !holds || !speaks(speakerFor(panel, lake), station) || f.gauge !== station) wrong.push(station);
    }
    expect(stands.length).toBeGreaterThan(400);                               // a floor, never the count: an empty read would pass the lines under it
    expect(wrong).toEqual([]);
    expect(own).toEqual(NO_CARD);
  }, 300_000);
});
