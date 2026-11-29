/**
 * (T1269, the survey tint) THE DEPTH COLOURING CARRIES THE DEPTH CREDIT (T1270's line), on both renderers' styles: the
 * colouring alone (the lakes' `surveyed` mode, no depth lines drawn) is enough; the plain map carries none.
 */
import { describe, expect, it } from "vitest";
import { creditLines } from "./credits";
import { nativeStyle } from "./native-style";
import { maplibreDialect } from "./native/maplibre/dialect";

type S = { layers: { id: string; layout?: Record<string, unknown> }[]; sources: Record<string, { attribution?: string }> };
const AT = { atlas: "file:///a.pmtiles", basemap: "file:///b.pmtiles" };
const base = { at: AT, theme: "light", view: "plain", modes: {}, hide: [], groups: {}, basemap: "map" as const,
               gauges: '{"type":"FeatureCollection","features":[]}' };

describe("the Depth colouring's credit (T1269 + T1270)", () => {
  it("the surveyed mode alone credits Lake depth; the plain look does not", () => {
    const tint = nativeStyle({ ...base, modes: { lake: "surveyed" } }, maplibreDialect).style as unknown as S;
    const plain = nativeStyle(base, maplibreDialect).style as unknown as S;
    expect([!!tint.sources["credit-depth"]?.attribution,
            tint.layers.find((l) => l.id === "credit-depth")?.layout?.visibility,
            !!plain.sources["credit-depth"]?.attribution]).toEqual([true, "visible", false]);
    expect(creditLines({ view: "plain", modes: { lake: "surveyed" }, groups: {}, basemap: "map" }).map((c) => c.label))
      .toContain("Lake depth");
  });

  it("(T1288, owner: \"© only\") the © list is the credit's one place: depth lines alone (the Info map's Depth segment hands both), the tint alone, or neither", () => {
    const names = (look: Parameters<typeof creditLines>[0]) => creditLines(look).map((c) => c.label).includes("Lake depth");
    expect([names({ view: "plain", modes: { lake: "surveyed" }, groups: { depth: true }, basemap: "map" }),
            names({ view: "plain", modes: {}, groups: { depth: true }, basemap: "map" }),
            names({ view: "plain", modes: { lake: "surveyed" }, groups: { depth: false }, basemap: "map" }),
            names({ view: "plain", modes: { lake: "runs" }, groups: { depth: false }, basemap: "map" })]).toEqual([true, true, true, false]);
  });
});
