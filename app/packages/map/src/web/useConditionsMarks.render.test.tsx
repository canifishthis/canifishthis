/** (T2198) The Conditions map's marks on the web map: the arrows over the temperatures whichever came first, the drops under the names, all gone with the tab. */
import { afterEach, expect, it } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { DROP, DROP_BEFORE, SIGN_FAR, SIGN_NAME, SIGN_NEAR, WARMTH } from "../conditions-marks";
import type { MapConditions } from "../map-props";
import { styledOnce } from "./ready";
import { useConditionsMarks } from "./useConditionsMarks";

afterEach(cleanup);

function fakeMap(layers: string[]) {
  const sources = new Map<string, object>(), images = new Set<string>();
  const m = {
    layers, sources, on: () => {}, once: () => {}, off: () => {}, isStyleLoaded: () => true, loaded: () => true,
    hasImage: (id: string) => images.has(id), addImage: (id: string) => { images.add(id); },
    getSource: (id: string) => sources.get(id), removeSource: (id: string) => { sources.delete(id); }, addSource: (id: string, s: object) => { sources.set(id, { ...s, setData: () => {} }); },
    getLayer: (id: string) => (layers.includes(id) ? { id } : undefined), getLayersOrder: () => layers,
    addLayer: (l: { id: string }, before?: string) => { layers.splice(before ? layers.indexOf(before) : layers.length, 0, l.id); },
    removeLayer: (id: string) => { layers.splice(layers.indexOf(id), 1); },
  };
  styledOnce.add(m as never);
  return m;
}
const SIGNS: MapConditions["signs"] = { only: false, at: [{ lon: -121, lat: 49, station: "A", dir: "up", band: 4, river: "Elk", day: "Fri", first: true }] };
const TEMPS: MapConditions["temps"] = [{ lon: -121, lat: 49, c: 19, minz: 7, text: "19°", warm: 1 }];
const DROPS: MapConditions["drops"] = { lon: [-121], lat: [49], stretch: [0], z: [6], steps: Uint8Array.of(3) };

it("temperatures switched on after the arrows go under them, so an arrow is never the one that finds no room", () => {
  const m = fakeMap(["land", DROP_BEFORE]), refs = { map: { current: m } } as never, arrows = [SIGN_NAME, SIGN_NEAR, SIGN_FAR];
  const h = renderHook(({ c }: { c: MapConditions | null }) => useConditionsMarks(refs, c, "light"), { initialProps: { c: { signs: SIGNS, temps: null, drops: DROPS } as MapConditions | null } });
  expect(m.layers).toEqual(["land", DROP, DROP_BEFORE, ...arrows]);
  h.rerender({ c: { signs: SIGNS, temps: TEMPS, drops: DROPS } });
  expect(m.layers).toEqual(["land", DROP, DROP_BEFORE, WARMTH, ...arrows]);
  h.rerender({ c: null });
  expect([m.layers, m.sources.size]).toEqual([["land", DROP_BEFORE], 0]);
});
