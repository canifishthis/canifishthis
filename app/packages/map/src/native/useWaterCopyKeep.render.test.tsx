/**
 * (T1742) THE OPEN WATER ON THE PHONE MAP, read from the installed atlas file by its box: drawn however far out the map is framed and
 * wherever it looks, worn at the first full render, and the camera left where it is.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { encodeTile } from "../mvt.fixture";
import { project } from "../trace-geometry";
import { WaterCopy } from "../water-copy";
import type { Live } from "./live";

vi.mock("./serverTiles", () => ({ serverArchive: () => ({
  maxZoom: async () => 12,
  tile: async (z: number, x: number, y: number) => (z === 12 && x === 660 && y === 1404
    ? encodeTile({ stream: [{ id: 501, type: 2, parts: [[[100, 100], [900, 900]]] }] }) : null),
}) }));
const { useWaterCopyKeep } = await import("./useWaterCopyKeep");

const [LON, LAT] = project(12, 660, 1404, 1, [0.5, 0.5]);
const BOX = [LON - 0.01, LAT - 0.005, LON + 0.01, LAT + 0.005] as const;
let n = 0;

function rig(rendered: boolean, box: readonly [number, number, number, number] | null) {
  const copy = { current: new WaterCopy() }, log: string[] = [];
  const live = { copy, copyTouched: { current: false }, copyStale: { current: true }, rendered: { current: rendered }, keepCopy: { current: null },
                 camNow: { current: { lon: -130, lat: 55, zoom: 8 } }, size: { current: { width: 400, height: 400 } },
                 atlas: { current: { getFeatureState: async () => ({ selected: true }) } } } as unknown as Live;
  const p = {
    at: { atlas: `file:///d/keep-${++n}.pmtiles`, basemap: "file:///d/basemap.pmtiles" }, highlight: [501], water: undefined,
    waterLine: { sections: [501], box }, look: { style: { layers: [] } } as never, labelWater: () => log.push("label"),
    copy: { current: { setFeatureState: async (f: { id: number }, s: object) => { log.push(`set ${f.id} ${JSON.stringify(s)}`); },
                       removeFeatureState: async () => {} } } as never,
    renderer: { litFeatures: async () => [], easeTo: (c: { zoom: number }) => log.push(`ease z${c.zoom}`) } as never,
    report: (e: unknown) => log.push(`fault ${String(e)}`),
  };
  const r = renderHook(() => useWaterCopyKeep(live, p));
  return { live, log, drawn: () => r.result.current.features.map((f) => [f.id, f.properties.copy_until]) };
}
const settle = async () => { for (let i = 0; i < 30; i++) await act(async () => { await Promise.resolve(); }); };

afterEach(cleanup);

describe("useWaterCopyKeep with the water's box", () => {
  it("framed far out and away from it: the line is drawn, labelled and lit, and the camera is not moved", async () => {
    const r = rig(true, BOX);
    await settle();
    expect(r.drawn()).toEqual([[501, 12]]);
    expect(r.log).toEqual(["label", 'set 501 {"selected":true}']);
  });

  it("read before the first full render: nothing is asked of the map until then, and it is drawn at that render", async () => {
    const r = rig(false, BOX);
    await settle();
    expect({ drawn: r.drawn(), log: r.log }).toEqual({ drawn: [], log: [] });
    (r.live.rendered as { current: boolean }).current = true;
    await act(async () => { await r.live.keepCopy.current!(); });
    expect(r.drawn()).toEqual([[501, 12]]);
    expect(r.log).toEqual(["label", 'set 501 {"selected":true}']);
  });

  it("the file has none of the water in its box: it steps in, as with no box", async () => {
    const r = rig(true, [10, 10, 10.01, 10.01]);
    await settle();
    expect({ drawn: r.drawn(), log: r.log }).toEqual({ drawn: [], log: ["ease z9"] });
  });

  it("with no box it steps in, as before", async () => {
    const r = rig(true, null);
    await settle();
    expect({ drawn: r.drawn(), log: r.log }).toEqual({ drawn: [], log: ["ease z9"] });
  });
});
