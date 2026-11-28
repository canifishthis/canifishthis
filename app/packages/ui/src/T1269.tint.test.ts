/**
 * (T1269, the survey tint) THE DEPTH COLOURING LIGHTS FROM THE RELEASE'S `lake-facts` (lakes/1). A 0.10.0 release ships
 * `digitised` for every lake whose depth lines the tiles draw, nothing `sheet` (no accepted chart match) and no stocking
 * (T200 is the next version): Depth is offered, Stocked stays grey. The words are whole strings (AGENTS 33): a plain lake
 * may have a paper chart nobody has placed, so it reads "No depth lines", never "Not surveyed".
 */
import { describe, expect, it } from "vitest";
import { availability, decodeLakeFacts, LAYER_DEFAULTS, LAYERS, layersVM, MAP_KEY, waterKeyWords, waterLegend } from "@app/core";
import { lakeModesReady, lakeValuesCarried } from "./lakeColour";

const HANDLES = [0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99];
/** lakes/1 as the pipeline's one writer makes it: no as-of day, each row (sid delta, survey, stocked + 1). */
const release = (...rows: (readonly [number, number, number])[]) => decodeLakeFacts(Uint8Array.from([
  0x42, 0x43, 0x4c, 0x4b, 1, ...HANDLES, 0, rows.length, ...rows.flat(),
]), "d768d6e135e62b99");
const entry = (id: string) => LAYERS.find((e) => e.id === id)!;

describe("the survey tint (T1269)", () => {
  it("a release with traced lakes and no stocking: Depth is offered, Stocked stays 'No data yet'", () => {
    const f = release([12, 2, 0], [3, 2, 0]);
    const carries = lakeValuesCarried(lakeModesReady({ facts: f, day: 46314 }));
    expect([f.surveyed, f.stocked, f.asof, f.survey(12), f.survey(15), f.survey(13), f.stockedDay(12),
            availability(entry("water.depth"), { carries, sheets: f.sheets, online: true }).state,
            availability(entry("water.stocked"), { carries, sheets: f.sheets, online: true }).state])
      .toEqual([2, 0, null, "digitised", "digitised", null, null, "ok", "no-data"]);
  });

  it("the switch off (SURVEY_TINT_SHIPS false: a file with no survey value): Depth is grey again", () => {
    const carries = lakeValuesCarried(lakeModesReady({ facts: release(), day: 46314 }));
    expect(availability(entry("water.depth"), { carries, sheets: 0, online: true }))
      .toEqual({ state: "no-data", reason: "No data yet: the release carries no values for it. It turns on by itself when one does." });
  });

  it("the words, whole: the 'Chart only' row appears from the DATA (a lake the release marks chart-only), none today", () => {
    expect([entry("water.depth").label, entry("water.depth").note]).toEqual(["Depth", "Which lakes have depth lines"]);
    const none = release([12, 2, 0], [3, 2, 0]), some = release([12, 2, 0], [3, 1, 0]);
    expect([none.sheets, some.sheets]).toEqual([0, 1]);
    expect(waterLegend("depth", none.sheets).map((r) => r.label)).toEqual([
      "Depth lines drawn",
      "No depth lines. Streams and wetlands draw plain: depth lines are for lakes only."]);
    expect(waterLegend("depth", some.sheets).map((r) => r.label)).toEqual([
      "Depth lines drawn", "Chart only, no lines drawn",
      "No depth lines. Streams and wetlands draw plain: depth lines are for lakes only."]);
    expect(MAP_KEY.depth).toEqual({ digitised: "Depth lines", sheet: "Chart only", none: "No depth lines" });
    expect(waterKeyWords("depth", none.sheets)).toEqual(["Depth lines", "No depth lines"]);
    expect(waterKeyWords("depth", some.sheets)).toEqual(["Depth lines", "Chart only", "No depth lines"]);
  });

  it("the sheet's key follows the loaded release (layersVM): the same two cases, through the view model", () => {
    const vm = (sheets: number) => layersVM("map", { ...LAYER_DEFAULTS, water: "water.depth" },
      { carries: { stocked: false, surveyed: true }, sheets, online: true }).water;
    expect([vm(0).legend.length, vm(1).legend.length, vm(0).keyWords, vm(1).keyWords]).toEqual(
      [2, 3, ["Depth lines", "No depth lines"], ["Depth lines", "Chart only", "No depth lines"]]);
  });
});
