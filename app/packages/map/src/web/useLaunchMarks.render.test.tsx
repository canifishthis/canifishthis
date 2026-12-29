/** (T1119) The launches, marinas and piers on the web map: under the stocked badges and the reader's marks, back after a style change, gone when taken away. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import type { AccessPoint } from "@app/core";
import { LAUNCH_LAYER, LAUNCH_SOURCE } from "../launch-marks";
import { MARK_RING } from "../point-marks";
import { STOCKED_DOT } from "../stocked-marks";
import { styledOnce } from "./ready";
import { useLaunchMarks } from "./useLaunchMarks";

afterEach(cleanup);

function fakeMap(layers: string[]) {
  const sources = new Map<string, { data: { features: unknown[] } }>(), on = new Map<string, Set<() => void>>();
  const m = {
    layers, sources, fire: (ev: string) => [...(on.get(ev) ?? [])].forEach((f) => f()),
    on: (ev: string, f: () => void) => { (on.get(ev) ?? on.set(ev, new Set()).get(ev)!).add(f); }, once: () => {},
    off: (ev: string, f: () => void) => { on.get(ev)?.delete(f); },
    listeners: () => [...on.values()].reduce((n, s) => n + s.size, 0),
    isStyleLoaded: () => true, loaded: () => true,
    getSource: (id: string) => sources.get(id), removeSource: (id: string) => { sources.delete(id); },
    addSource: (id: string, s: { data: { features: unknown[] } }) => {
      const src = { ...s, setData: (d: { features: unknown[] }) => { src.data = d; } };
      sources.set(id, src);
    },
    getLayer: (id: string) => (layers.includes(id) ? { id } : undefined), getLayersOrder: () => layers,
    addLayer: (l: { id: string }, before?: string) => { layers.splice(before ? layers.indexOf(before) : layers.length, 0, l.id); },
    removeLayer: (id: string) => { layers.splice(layers.indexOf(id), 1); },
  };
  styledOnce.add(m as never);
  return m;
}
const P: AccessPoint = { kind: "launch", lon: -120, lat: 50, name: null, source: "osm", camp_sites: null, possibly_private: null };

describe("(T1119) the launch marks on the web map", () => {
  it("goes under the badges and the reader's marks, follows the points, comes back after a style change, leaves nothing behind", () => {
    const m = fakeMap(["land", STOCKED_DOT, MARK_RING]), refs = { map: { current: m } } as never;
    const h = renderHook(({ p }: { p: AccessPoint[] | null }) => useLaunchMarks(refs, p, "light"), { initialProps: { p: [P] as AccessPoint[] | null } });
    expect(m.layers).toEqual(["land", LAUNCH_LAYER, STOCKED_DOT, MARK_RING]);
    h.rerender({ p: [P, { ...P, lon: -121 }] });
    expect(m.sources.get(LAUNCH_SOURCE)!.data.features.length).toBe(2);
    m.layers.splice(0, 9, "land", MARK_RING);
    m.sources.clear();
    m.fire("styledata");
    expect([m.layers, m.sources.get(LAUNCH_SOURCE)!.data.features.length]).toEqual([["land", LAUNCH_LAYER, MARK_RING], 2]);
    h.rerender({ p: null });
    expect([m.layers, m.sources.size, m.listeners()]).toEqual([["land", MARK_RING], 0, 0]);
  });
});
