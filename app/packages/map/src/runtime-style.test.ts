/**
 * P11: the map's glyphs and sprites come from the release's map assets when it names them (`releaseTiles` → `assets`:
 * the installed folder on a phone, the release url on the web), else the environment's data host (the caller's, T404).
 */
import { describe, expect, it } from "vitest";
import { runtimeStyle } from "./runtime-style";
import { PMTILES } from "./tile-access";

const AT = { atlas: "a.pmtiles", basemap: "b.pmtiles" };

describe("runtimeStyle: glyphs and sprites", () => {
  it("reads them from the release's assets folder, the sprite following the theme", () => {
    const at = { ...AT, assets: "file:///doc/release/tiles/v1/map-assets-1/" };
    const light = runtimeStyle(at, "light", {}, PMTILES), dark = runtimeStyle(at, "dark", {}, PMTILES);
    expect(light.glyphs).toBe("file:///doc/release/tiles/v1/map-assets-1/fonts/{fontstack}/{range}.pbf");
    expect(light.sprite).toBe("file:///doc/release/tiles/v1/map-assets-1/sprites/v4/light");
    expect(dark.sprite).toBe("file:///doc/release/tiles/v1/map-assets-1/sprites/v4/dark");
  });

  it("(T404) names NO host when no assets folder is given — never another environment's, never a third-party CDN", () => {
    const s = runtimeStyle(AT, "dark", {}, PMTILES);
    expect(s.glyphs).toBe("/map-assets/v1/fonts/{fontstack}/{range}.pbf");
    expect(s.sprite).toBe("/map-assets/v1/sprites/v4/dark");
  });
});

/*
 * (T2151) A gauge's dot, the river under it and the key's swatch are one colour: the step's token, none a status's (T83: warm wore
 * `color.status.restricted`, so a warm river's dot read as a permit area).
 */
describe("the temperature colours", () => {
  it("paint each step with its own token, no status's, on the dot, the line and the lake alike", async () => {
    const { gaugeDotColour } = await import("./gaugeDots");
    const { resolveTheme, tempStepColour } = await import("./style");
    const { paintFor } = await import("./paint");
    for (const theme of ["light", "dark", "cvd"] as const) {
      const t = resolveTheme(theme) as Record<string, string>;
      const steps = ["t1", "t2", "t3", "t4", "t5", "t6"] as const;
      const pairs = steps.flatMap((s) => [s, t[`color.temp.${s}`]]);
      expect([theme, gaugeDotColour(theme, "temperature")]).toEqual([theme,
        ["match", ["coalesce", ["get", "temperatureStep"], "unknown"], ...pairs, t["color.water.ungauged"]]]);
      for (const layer of ["stream", "lake"]) {
        const line = JSON.stringify(paintFor(layer, "temperature", resolveTheme(theme)));
        expect([theme, layer, line.includes('["feature-state","temp"]'), line.includes(t["color.water.ungauged"]!),
                steps.filter((s) => !line.includes(t[`color.temp.${s}`]!))]).toEqual([theme, layer, true, true, []]);
      }
      // over satellite the dot wears the satellite set, as the river does (the line: contract.ts, `onImageryTokens`)
      expect([theme, gaugeDotColour(theme, "temperature", true)]).toEqual([theme,
        ["match", ["coalesce", ["get", "temperatureStep"], "unknown"], ...steps.flatMap((s) => [s, t[`color.imagery.temp.${s}`]]), t["color.water.ungauged"]]]);
      const statuses = ["open", "restricted", "closed", "own", "base", "no_access"].map((s) => t[`color.status.${s}`]);
      expect([theme, steps.filter((s) => statuses.includes(tempStepColour(theme, s)))]).toEqual([theme, []]);
    }
  });
});

/*
 * T126: the flow dots read `ramp` — the value already in the standing channel's units (`toRamp` in @app/ui) — against the
 * river's own stops, so a dot under Change sits in the change domain (200-300) beside the river it is on. Mutation: read
 * `percentile` x 100 again -> the input differs and the dot paints Change on the percentile ramp.
 */
describe("the flow dots", () => {
  it("interpolate the feature's ramp value over the stream's standing stops, Change's domain included", async () => {
    const { gaugeDotColour } = await import("./gaugeDots");
    // (T586) a station silent in the asked quantity is drawn muted (the ungauged grey): the ramp is the case's else
    const c = gaugeDotColour("light", "standing") as unknown[];
    expect(c.slice(0, 2)).toEqual(["case", ["==", ["get", "muted"], true]]);
    expect(typeof c[2]).toBe("string");
    const e = c[3] as unknown[];
    const stops = e.slice(3).filter((_, i) => i % 2 === 0) as number[];
    expect([e.slice(0, 3), stops.some((s) => s < 100), stops.some((s) => s >= 200)])
      .toEqual([["interpolate", ["linear"], ["coalesce", ["get", "ramp"], -1]], true, true]);
  });
});

/* (T420) the ground's fills draw no antialiased outline (a second pass over the most detailed polygons zoomed out);
 * ours keep theirs */
describe("the basemap's fills (T420)", () => {
  it("draw without the antialias outline pass; our own fills keep the default", () => {
    const layers = runtimeStyle(AT, "light", {}, PMTILES).layers as { id: string; type?: string; source?: string; paint?: Record<string, unknown> }[];
    const ground = layers.filter((l) => l.type === "fill" && l.source === "basemap");
    expect(ground.length).toBeGreaterThan(5);
    for (const l of ground) expect([l.id, l.paint?.["fill-antialias"]]).toEqual([l.id, false]);
    const ours = layers.filter((l) => l.type === "fill" && l.source === "atlas");
    expect(ours.length).toBeGreaterThan(5);
    for (const l of ours) expect([l.id, l.paint?.["fill-antialias"]]).toEqual([l.id, undefined]);
  });
});

/*
 * (T923) the reserve's / parcel's satellite casing is drawn over satellite only: the first frame (a drawn map) carries it at
 * opacity 0 in every theme, so it never shows around a reserve before the ground is applied.
 */
describe("(T923) the satellite casings on the first frame", () => {
  it("are at line-opacity 0 in every theme (the drawn map)", () => {
    for (const theme of ["light", "dark", "cvd"]) {
      const layers = runtimeStyle(AT, theme, {}, PMTILES).layers as { id: string; paint?: Record<string, unknown> }[];
      const casings = layers.filter((l) => l.id.endsWith("__casing"));
      expect(casings.map((l) => l.id).sort(), theme).toEqual(["indigenous_land__casing", "parcel_private__casing"]);
      for (const c of casings) expect(c.paint?.["line-opacity"], `${theme} ${c.id}`).toBe(0);
    }
  });
});
