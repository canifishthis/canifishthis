/**
 * (T1301 B, owner 2026-11-29: "the chart in info should always show the chart even if on main map it wouldn't at the
 * zoom") THE INFO MAP'S RUNS ARE DRAWN AT EVERY ZOOM. The depth half is c63758df0 (#460, `T1289.depth-bands.test.ts`);
 * this is the runs half, a T1413 leftover.
 *
 * On the Info map's Runs segment the runs are one channel in two forms, and no zoom draws neither:
 *   - below the handover (`FIELD_HANDOVER_Z`): the watershed groups wear the runs (`basin` in mode "runs", `fieldOn`),
 *     and the basin layer draws up to the handover (its maxzoom is exclusive);
 *   - from the handover up: every water wears the runs (`stream`, `lake`, ... in mode "runs"), and a layer the field
 *     covers takes the handover as its floor only while the field is on (`contract.zoomFor`), so it draws from there.
 * Read from the real style (style.json / style.meta.json) and the app's one colouring decision (`mapModes`).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIELD_HANDOVER_Z, STYLE_META } from "@app/map";
import { mapModes, type MapModeInput } from "@app/ui";

const MAP_STYLE = JSON.parse(readFileSync(new URL("../packages/map/style/style.json", import.meta.url).pathname, "utf8")) as {
  layers: { id: string; minzoom?: number; maxzoom?: number }[] };
const layer = (id: string) => MAP_STYLE.layers.find((l) => l.id === id)!;

const INFO_RUNS: MapModeInput = {
  tab: "runs", flowParam: "discharge", horizon: 0, zoomedOut: false, paired: true, statusOk: true,
  water: "regulations", groups: { depth: false, admin: true }, basemap: "map", imageryUp: true,
  runs: true, runsField: true,
};
const WATERS = ["stream", "lake", "lake_flowing", "wetland_flowing"] as const;

/** What the Info map's Runs segment draws the runs with at `z`: the field, the waters, or nothing. */
function runsAt(z: number): "field" | "waters" | "nothing" {
  const zoomedOut = z < FIELD_HANDOVER_Z;
  const m = mapModes({ ...INFO_RUNS, zoomedOut });
  const basin = layer(STYLE_META.field!.layer);
  if (m.fieldOn && m.modes.basin === "runs" && z >= (basin.minzoom ?? 0) && z < basin.maxzoom!) return "field";
  const floor = (id: string) => Math.max(STYLE_META.field!.covers[id] ?? layer(id).minzoom ?? 0,
                                          m.fieldOn ? FIELD_HANDOVER_Z : 0);
  if (WATERS.every((id) => m.modes[id] === "runs" && z >= floor(id))) return "waters";
  return "nothing";
}

describe("(T1301 B) the Info map draws the runs at every zoom", () => {
  it("the field below the handover, the waters from it, and no zoom between draws neither", () => {
    const zooms = Array.from({ length: 45 }, (_, i) => i / 2);          // z0 to z22, every half step
    const drawn = zooms.map((z) => [z, runsAt(z)] as const);
    expect(drawn.filter(([, d]) => d === "nothing")).toEqual([]);
    expect(drawn.filter(([z, d]) => (z < FIELD_HANDOVER_Z) !== (d === "field"))).toEqual([]);
  });

  it("the style's handover is the basin layer's maxzoom (exclusive), so the two forms meet exactly", () => {
    expect(layer(STYLE_META.field!.layer).maxzoom).toBe(FIELD_HANDOVER_Z);
    expect(STYLE_META.field!.drawnIn).toContain("runs");
    expect(FIELD_HANDOVER_Z).toBeGreaterThan(0);
  });

  it("a feed with no zoomed-out field: the waters keep the runs at every zoom, never blank", () => {
    // with no field in the feed (an older feed), the waters keep their own floor at every zoom: still runs, never nothing
    const m = mapModes({ ...INFO_RUNS, runsField: false, zoomedOut: true });
    expect([m.fieldOn, m.modes.stream]).toEqual([false, "runs"]);
  });
});
