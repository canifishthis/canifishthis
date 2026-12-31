/**
 * (T1269, the survey tint) THE DEPTH COLOURING LIGHTS FROM THE RELEASE'S `lake-facts` (lakes/2). A 0.10.0 release ships
 * `digitised` for every lake whose depth lines the tiles draw, nothing `sheet` (no accepted chart match) and no stocking
 * (T200 is the next version): Depth is offered, Stocked stays grey. The words are whole strings (AGENTS 33): a plain lake
 * may have a paper chart nobody has placed, so it reads "No depth lines", never "Not surveyed".
 */
import { describe, expect, it } from "vitest";
import { availability, decodeLakeFacts, depthKeyWords, depthLegend, LAYER_DEFAULTS, LAYERS, layersVM, MAP_KEY } from "@app/core";
import { lakeModesReady, lakeValuesCarried, releaseHasDepthTint } from "./lakeColour";

const HANDLES = [0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99];
/** lakes/2 as the pipeline's one writer makes it: no as-of day, each row (sid delta, survey, stocked + 1). */
const release = (...rows: (readonly [number, number, number])[]) => decodeLakeFacts(Uint8Array.from([
  0x42, 0x43, 0x4c, 0x4b, 2, ...HANDLES, 0, rows.length, ...rows.flatMap((r) => [...r, 0, 0, 0]),
]), "d768d6e135e62b99");
const entry = (id: string) => LAYERS.find((e) => e.id === id)!;

describe("the survey tint (T1269, T1288: Depth is the Info map's, not a Layers choice)", () => {
  const colour = (f: ReturnType<typeof release>) => ({ feed: { facts: f, day: 46314 }, file: "ready" as const });
  it("a release with traced lakes and no stocking: the Info Depth segment is offered, Stocked stays 'No data yet'", () => {
    const f = release([12, 2, 0], [3, 2, 0]);
    const carries = lakeValuesCarried(lakeModesReady({ facts: f, day: 46314 }));
    expect([f.surveyed, f.stocked, f.asof, f.survey(12), f.survey(15), f.survey(13), f.stockedDay(12),
            releaseHasDepthTint(colour(f)),
            availability(entry("water.stocked"), { carries, online: true }).state])
      .toEqual([2, 0, null, "digitised", "digitised", null, null, true, "no-data"]);
  });

  it("the switch off (SURVEY_TINT_SHIPS false: a file with no survey value): no Depth segment", () => {
    expect([releaseHasDepthTint(colour(release())), releaseHasDepthTint({ feed: null })]).toEqual([false, false]);
  });

  it("the words, whole: the 'Chart only' row appears from the DATA (a lake the release marks chart-only), none today", () => {
    const none = release([12, 2, 0], [3, 2, 0]), some = release([12, 2, 0], [3, 1, 0]);
    expect([none.sheets, some.sheets]).toEqual([0, 1]);
    expect(depthLegend(none.sheets).map((r) => r.label)).toEqual([
      "Depth lines drawn",
      "No depth lines. Streams and wetlands have no colour here. Depth lines are for lakes only."]);
    expect(depthLegend(some.sheets).map((r) => r.label)).toEqual([
      "Depth lines drawn", "Depth chart only. No depth lines.",
      "No depth lines. Streams and wetlands have no colour here. Depth lines are for lakes only."]);
    expect(MAP_KEY.depth).toEqual({ digitised: "Depth lines", sheet: "Chart only", none: "No depth lines",
      both: "Depth lines and chart", far: "The numbers say how many lakes. Tap to zoom in." });
    expect(depthKeyWords(none.sheets)).toEqual(["Depth lines", "No depth lines"]);
    expect(depthKeyWords(some.sheets)).toEqual(["Depth lines", "Chart only", "No depth lines"]);
  });

  it("the Layers sheet carries no Depth, whatever the release holds", () => {
    // (T1302) and no colouring at all: the sheet lists none, the Regulations key (4 rows) is the Key card's
    const vm = layersVM("map", LAYER_DEFAULTS, { carries: { stocked: false }, online: true });
    expect([vm.overlays.rows.map((r) => r.id), vm.water.legend.length]).toEqual([["overlay.spots", "overlay.private", "overlay.obstacles", "overlay.riverPlaces"], 4]);
  });
});
