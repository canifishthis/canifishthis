/**
 * (T235) The map's credits follow what it draws: the always-drawn sources carry theirs, and a mode's or an overlay's
 * credit is on exactly while the look draws it — on the web by the layer's visibility (MapLibre lists the sources a
 * visible layer reads), on a phone by the style itself (MapLibre Native, before T1433, listed every source's credit, so a hidden one is
 * dropped).
 */
import { describe, expect, it } from "vitest";
import { IMAGERY } from "@app/core";
import { ATLAS_CREDIT, BASEMAP_CREDIT, creditId, creditLines, lineText, MAP_CREDITS_DRAWN, OSM_PART, partsHtml } from "./credits";
import { nativeStyle } from "./native-style";
import { mapboxDialect } from "./native/mapbox/dialect";
import { runtimeStyle } from "./runtime-style";
import { PMTILES } from "./tile-access";

type S = { layers: { id: string; layout?: Record<string, unknown>; paint?: Record<string, unknown> }[];
           sources: Record<string, { attribution?: string; type?: string; url?: string }> };
const AT = { atlas: "file:///a.pmtiles", basemap: "file:///b.pmtiles" };
const base = { at: AT, theme: "light", view: "plain", modes: {}, hide: [], groups: {}, basemap: "map" as const,
               gauges: '{"type":"FeatureCollection","features":[]}' };
const credited = (s: S) => Object.entries(s.sources).filter(([, v]) => v.attribution).map(([k]) => k).sort();

describe("the map's credits (T235)", () => {
  it("credits OpenStreetMap (ODbL wording, linked) and the Province on the always-drawn sources", () => {
    const s = runtimeStyle(AT, "light", {}, PMTILES) as unknown as S;
    expect(s.sources.basemap!.attribution).toBe(BASEMAP_CREDIT);
    expect(BASEMAP_CREDIT).toContain("© OpenStreetMap contributors");
    expect(BASEMAP_CREDIT).toContain("https://www.openstreetmap.org/copyright");
    expect(s.sources.atlas!.attribution).toBe(ATLAS_CREDIT);
    expect(ATLAS_CREDIT).toContain("OGL-BC");
    expect(ATLAS_CREDIT).toContain("OpenStreetMap contributors");
    // (owner 2026-10-28 audit) the always-drawn no-access land and reserves are OpenStreetMap data
    expect(ATLAS_CREDIT).toContain("access land");
  });

  it("gives each mode/overlay credit its own source and a layer that draws nothing, hidden by default", () => {
    const s = runtimeStyle(AT, "light", {}, PMTILES) as unknown as S;
    for (const c of MAP_CREDITS_DRAWN) {
      expect(s.sources[creditId(c)]!.attribution).toBe(c.html);
      const l = s.layers.find((x) => x.id === creditId(c))!;
      expect(l.layout!.visibility).toBe("none");
      expect(l.paint!["circle-opacity"]).toBe(0);
    }
  });

  it("on a phone: a credit stays only while the look draws its data", () => {
    const plain = nativeStyle(base, mapboxDialect).style as unknown as S;
    expect(credited(plain)).toEqual(["atlas", "basemap", "gauges", "credit-ground-atlas", "credit-ground-basemap"].filter((k) => plain.sources[k]?.attribution).sort());
    // no MODE or overlay credit (the ground's two, `credit-ground-*`, are always on the phone's style)
    expect(credited(plain).filter((k) => k.startsWith("credit-")).sort()).toEqual(["credit-ground-atlas", "credit-ground-basemap"]);
    const sat = nativeStyle({ ...base, basemap: "satellite" }, mapboxDialect).style as unknown as S;
    expect(credited(sat).filter((k) => k.startsWith("credit-ground-"))).toEqual(["credit-ground-atlas"]);

    const salmon = nativeStyle({ ...base, modes: { stream: "salmon" } }, mapboxDialect).style as unknown as S;
    expect(credited(salmon)).toContain("credit-salmon");
    expect(credited(salmon)).not.toContain("credit-obstacles");

    const obstacles = nativeStyle({ ...base, groups: { obstacles: true } }, mapboxDialect).style as unknown as S;
    expect(credited(obstacles)).toContain("credit-obstacles");
    expect(obstacles.layers.find((l) => l.id === "credit-obstacles")!.layout!.visibility).toBe("visible");
    expect(credited(obstacles)).not.toContain("credit-salmon");

    // (T1270) the depth lines on: Lake depth is credited, and only then
    const depth = nativeStyle({ ...base, groups: { depth: true } }, mapboxDialect).style as unknown as S;
    expect(credited(depth)).toContain("credit-depth");
    expect(depth.layers.find((l) => l.id === "credit-depth")!.layout!.visibility).toBe("visible");
    expect(credited(plain)).not.toContain("credit-depth");
  });

  it("names the publisher and the licence the data comes under", () => {
    const by = Object.fromEntries(MAP_CREDITS_DRAWN.map((c) => [c.id, c.html]));
    expect(by.salmon).toContain("Fisheries and Oceans Canada");
    expect(by.runs).toContain("Pacific Salmon Foundation");
    expect(by.obstacles).toMatch(/FISS, WRIS, PSCIS.*OGL-BC/);
    expect(by.stocking).toContain("OGL-BC");
    // (owner 2026-11-30, T1333: "access only is acceptable risk") the vector charts are OGL-BC, linked as the others are
    expect(by.depth).toBe('Lake depth: Province of British Columbia (<a href="https://www2.gov.bc.ca/gov/content/data/'
      + 'policy-standards/data-policies/open-data/open-government-licence-bc" target="_blank" rel="noopener">OGL-BC</a>)');
  });

  it("(T1333) every line, whole: the publishers, names and licences come from the one source registry", () => {
    const text = (look: Parameters<typeof creditLines>[0]) => creditLines(look).map(lineText);
    expect(text({ view: "default", modes: { stream: "salmon", lake: "stocked" }, groups: { depth: true, obstacles: true },
                  basemap: "map" })).toEqual([
      "Basemap: © OpenStreetMap contributors · © Protomaps",
      "Streams, lakes and rules: Province of British Columbia (OGL-BC) · Freshwater Atlas & Freshwater Fishing Regulations "
        + "Synopsis · some names, waters, places and access land © OpenStreetMap contributors",
      "Gauges: Environment and Climate Change Canada",
      "Salmon: Fisheries and Oceans Canada (not an official version)",
      "Stocking: Province of British Columbia (OGL-BC)",
      "Lake depth: Province of British Columbia (OGL-BC)",
      "Fish obstacles: Province of British Columbia — FISS, WRIS, PSCIS (OGL-BC)",
    ]);
    expect(text({ view: "default", modes: { stream: "runs" }, groups: {}, basemap: "satellite" })).toEqual([
      "Imagery: Powered by Esri · Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community",
      "Streams, lakes and rules: Province of British Columbia (OGL-BC) · Freshwater Atlas & Freshwater Fishing Regulations "
        + "Synopsis · some names, waters, places and access land © OpenStreetMap contributors",
      "Gauges: Environment and Climate Change Canada",
      "Run timing: Pacific Salmon Foundation (with permission) · Fisheries and Oceans Canada (OGL-Canada)",
    ]);
    // (T1270) Lake depth is credited while its lines or the Depth colouring are drawn, and only then
    const depth = "Lake depth: Province of British Columbia (OGL-BC)";
    expect(text({ view: "default", modes: { lake: "surveyed" }, groups: {}, basemap: "map" })).toContain(depth);
    expect(text({ view: "default", modes: {}, groups: {}, basemap: "map" })).not.toContain(depth);
  });

  // (T1431 review) ON A PHONE THE ENGINE'S OWN (i) IS THE CREDIT BUTTON: it lists each style source's `attribution`. So the
  // credits our card names are only as whole as the sources' attributions: every line `creditLines` gives for a look
  // (OpenStreetMap, the Province, ECCC, DFO, the imagery, ...) must be found in the sources of the style that look makes,
  // on each engine's dialect. A credit that went missing from the sources would be missing from the phone's (i) too.
  describe("every credit line is in the style's source attributions, on each engine", () => {
    const looks: { view: string; modes: Record<string, string>; groups: Record<string, boolean>; basemap: "map" | "satellite" }[] = [
      { view: "plain", modes: {}, groups: {}, basemap: "map" as const },
      { view: "plain", modes: {}, groups: {}, basemap: "satellite" as const },
      { view: "default", modes: { stream: "salmon", lake: "stocked" }, groups: { depth: true, obstacles: true }, basemap: "map" as const },
      { view: "conditions", modes: { stream: "runs" }, groups: {}, basemap: "satellite" as const },
    ];
    for (const [name, dialect] of [["engine style (Mapbox and MapLibre share it)", mapboxDialect]] as const) {
      for (const look of looks) {
        it(`${name}: ${look.view} ${Object.values(look.modes).join("+") || "plain"} on ${look.basemap}`, () => {
          const s = nativeStyle({ ...base, ...look }, dialect).style as unknown as S;
          // only what the SDK's (i) really lists: never a vector source read by `url` (the local tile server's TileJSON wins there).
          // Compared as HTML, part by part, through the one builder that wrote the attribution (`partsHtml`): no hand-stripping of tags
          const all = Object.values(s.sources).filter((x) => x.type !== "vector" || !x.url).map((x) => x.attribution ?? "").join(" · ");
          // the imagery line is the provider's own wording, which its source carries as authored (a link inside it): `IMAGERY.attribution`
          // ("Powered by " + the link + " · Source: ..."): its first words and its source line, each whole
          if (look.basemap === "satellite" && IMAGERY.attribution) {
            const [head, ...rest] = IMAGERY.attribution.split(" · ");
            expect([all.includes(head!.split(" ").slice(0, 2).join(" ")), all.includes(rest.join(" · "))]).toEqual([true, true]);
          }
          const missing = creditLines(look).filter((l) => l.id !== "imagery").flatMap((l) => l.parts).filter((p) => (typeof p === "string" ? p.trim().length > 2 : true))
            .map((p) => partsHtml([typeof p === "string" ? p.trim() : p])).filter((h) => !all.includes(h));
          expect(missing).toEqual([]);
          expect(all).toContain(partsHtml([OSM_PART]));
        });
      }
    }
  });
});
