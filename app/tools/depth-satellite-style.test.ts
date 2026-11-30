/**
 * T1307 — THE SATELLITE STYLE IS WHAT IT WAS (owner: "satellite output EXACTLY as today"). The depth-bands clear (`paint.ts` `fromZoom`) became
 * a zoom step on the drawn map; over imagery the lake's fill and outline merge it back to the ramp they carried before (`on-imagery.ts`).
 * `fixtures/map-style/depth-satellite.json` holds the lake layers' paint as the phone's satellite style composed them with origin/main's
 * `paint.ts` and `on-imagery.ts` (recorded so with `STYLE_GOLDEN=write`; the grey no-chart colour, T1307 A, is in it): the Info map's Depth colouring (lake
 * surveyed, group depth) and the plain colouring, in every theme. The golden `composed.json` has no satellite depth case; this is it.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { STYLE_META } from "@app/map";
import { nativeStyle, type NativeStyleInput } from "../packages/map/src/native-style";
import { maplibreDialect } from "../packages/map/src/native/maplibre/dialect";

const FIXTURE = fileURLToPath(new URL("../fixtures/map-style/depth-satellite.json", import.meta.url));
const PHONE = { atlas: "file:///phone/release/tiles/atlas.pmtiles", basemap: "file:///phone/basemap.pmtiles",
                outside: "file:///phone/release/tiles/bc_outside.geojson", assets: "file:///phone/release/map-assets/" };
const GAUGES = '{"type":"FeatureCollection","features":[]}';
const LAYERS = ["water-copy-fill", "lake", "lake__edge", "lake_uncharted", "lake_uncharted__edge"];

function looks(): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {};
  for (const theme of Object.keys(STYLE_META.themes))
    for (const [name, lake, groups] of [["depth", "surveyed", { depth: true }], ["plain", "plain", {}]] as const) {
      const v = STYLE_META.views.find((x) => x.id === "plain")!;
      const input = { at: PHONE, theme, basemap: "satellite", groups, focus: false, gauges: GAUGES, view: v.id,
                      modes: { ...v.modes, lake }, hide: [...(v.hide ?? [])], show: [...(v.show ?? [])] } as unknown as NativeStyleInput;
      const style = JSON.parse(JSON.stringify(nativeStyle(input, maplibreDialect).style)) as { layers: { id: string; paint?: unknown }[] };
      out[`phone · ${name} · ${theme} · satellite`] = Object.fromEntries(LAYERS.map((id) => [id, style.layers.find((l) => l.id === id) ?? null]));
    }
  return out;
}

describe("(T1307) the satellite style's lake layers are as they were, for the Depth colouring and the plain one", () => {
  if (process.env.STYLE_GOLDEN === "write")
    it("records fixtures/map-style/depth-satellite.json (a recording run never passes)", () => {
      writeFileSync(FIXTURE, JSON.stringify(looks(), null, 1) + "\n");
      expect("recorded").toBe("not a check");
    });
  else
    it("matches the recording, byte for byte, in every theme", () => {
      const held = JSON.parse(readFileSync(FIXTURE, "utf8")) as Record<string, unknown>;
      const now = looks();
      expect(Object.keys(now)).toEqual(Object.keys(held));
      for (const k of Object.keys(now)) expect(JSON.stringify(now[k]), k).toBe(JSON.stringify(held[k]));
    });
});
