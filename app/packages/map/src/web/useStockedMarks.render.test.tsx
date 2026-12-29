/** (T200) The stocked lakes on the web map: drawn once per theme, under the reader's own marks, gone with the segment; a click on a group zooms in. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import type { StockedMapMark } from "../map-props";
import { MARK_RING } from "../point-marks";
import { CHART_LAYER_IDS, CHART_SOURCE } from "../chart-marks";
import { STOCKED_GROUP_SOURCE, STOCKED_LAYER_IDS, STOCKED_SOURCE } from "../stocked-marks";
import * as marksOf from "../stocked-marks";
import { styledOnce } from "./ready";
import { hitStocked, openStockedGroup, useStockedMarks } from "./useStockedMarks";

afterEach(cleanup);

function fakeMap(layers: string[]) {
  const sources = new Map<string, object>(), images = new Set<string>(), on = new Map<string, Set<() => void>>(), eased: unknown[] = [];
  const m = {
    layers, sources, images, eased,
    fire: (ev: string) => [...(on.get(ev) ?? [])].forEach((f) => f()),
    on: (ev: string, f: () => void) => { (on.get(ev) ?? on.set(ev, new Set()).get(ev)!).add(f); }, once: () => {},
    off: (ev: string, f: () => void) => { on.get(ev)?.delete(f); },
    listeners: () => [...on.values()].reduce((n, s) => n + s.size, 0),
    isStyleLoaded: () => true, loaded: () => true,
    hasImage: (id: string) => images.has(id), addImage: (id: string) => { images.add(id); },
    getSource: (id: string) => sources.get(id), removeSource: (id: string) => { sources.delete(id); },
    addSource: (id: string, s: object) => { sources.set(id, { ...s, setData: () => {}, getClusterExpansionZoom: async (c: number) => c }); },
    getLayer: (id: string) => (layers.includes(id) ? { id } : undefined), getLayersOrder: () => layers,
    addLayer: (l: { id: string }, before?: string) => { layers.splice(before ? layers.indexOf(before) : layers.length, 0, l.id); },
    removeLayer: (id: string) => { layers.splice(layers.indexOf(id), 1); },
    queryRenderedFeatures: () => [{ properties: { cluster_id: 6 }, geometry: { type: "Point", coordinates: [-121, 51] } }],
    unproject: ([x, y]: [number, number]) => ({ lng: x, lat: y }),
    easeTo: (c: unknown) => { eased.push(c); },
  };
  styledOnce.add(m as never);
  return m;
}
const MARK: StockedMapMark = { lon: -120, lat: 50, sid: 1, band: "season", size: "big", likely: false, counted: true, bigBand: "season" };

describe("(T200) the stocked lakes on the web map", () => {
  it("goes under the reader's marks, comes back after a style change without drawing its pictures again, and leaves nothing behind", () => {
    const m = fakeMap(["land", MARK_RING]), drawn = vi.spyOn(marksOf, "stockedImages");
    const refs = { map: { current: m } } as never;
    const h = renderHook(({ marks }: { marks: readonly StockedMapMark[] | null }) => useStockedMarks(refs, marks, null, "light"), { initialProps: { marks: [MARK] as readonly StockedMapMark[] | null } });
    const whole = [...m.layers];
    expect([whole[0], whole.at(-1), [...whole.slice(1, -1)].sort()]).toEqual(["land", MARK_RING, [...STOCKED_LAYER_IDS].sort()]);
    m.layers.splice(1, STOCKED_LAYER_IDS.length); m.sources.clear(); m.images.clear();   // the style was put on anew
    m.fire("styledata"); m.fire("styledata");
    expect([m.layers, [...m.sources.keys()].sort(), drawn.mock.calls.length]).toEqual([whole, [STOCKED_SOURCE, STOCKED_GROUP_SOURCE].sort(), 1]);
    h.rerender({ marks: null });
    expect([m.layers, m.sources.size, m.listeners()]).toEqual([["land", MARK_RING], 0, 0]);
  });

  it("(T2125) the lakes with a depth chart, in the same way; a group of theirs parts by their own source", async () => {
    const m = fakeMap(["land", MARK_RING]), refs = { map: { current: m } } as never;
    const h = renderHook(({ on }: { on: boolean }) => useStockedMarks(refs, null, on ? [{ lon: -120, lat: 50, sid: 1, lines: true }] : null, "light"), { initialProps: { on: true } });
    expect([[...m.layers.slice(1, -1)].sort(), [...m.sources.keys()]]).toEqual([[...CHART_LAYER_IDS].sort(), [CHART_SOURCE]]);
    await openStockedGroup(m as never, hitStocked(m as never, 1, 1) as never);
    expect(m.eased).toEqual([{ center: [-121, 51], zoom: 6.1 }]);
    h.rerender({ on: false });
    expect([m.layers, m.sources.size, m.listeners()]).toEqual([["land", MARK_RING], 0, 0]);
  });

  it("a click between two lakes opens the one whose mark is there, not the one whose name is; on a name alone its own lake", () => {
    const m = fakeMap([...STOCKED_LAYER_IDS]) as unknown as { queryRenderedFeatures: unknown; unproject: unknown };
    m.unproject = () => ({ lat: 50, lng: -120 });
    const at = (sid: number, lat: number) => ({ properties: { sid, lat, lon: -120 } });
    const hit = (marks: object[]) => {
      m.queryRenderedFeatures = (_b: unknown, o: { layers: string[] }) => [...(o.layers.includes(marksOf.STOCKED_NAME) ? [at(1, 50.001)] : []), ...(o.layers.includes(marksOf.STOCKED_BIG) ? marks : [])];
      return (hitStocked(m as never, 1, 1) as { sid: number }).sid;
    };
    expect([hit([at(2, 50.002)]), hit([])]).toEqual([2, 1]);
  });

  it("a click on a group zooms in to where it parts; with its source gone it says so", async () => {
    const m = fakeMap([...STOCKED_LAYER_IDS]);
    const hit = hitStocked(m as never, 1, 1);
    expect(hit).toEqual({ clusterId: 6, lat: 51, lon: -121 });
    await expect(openStockedGroup(m as never, hit as never)).rejects.toThrow("stocked lakes: a tapped group's source t200-stocked-groups or t2125-charts is gone");
    m.addSource(STOCKED_GROUP_SOURCE, {});
    await openStockedGroup(m as never, hit as never);
    expect(m.eased).toEqual([{ center: [-121, 51], zoom: 6.1 }]);
    expect(hitStocked(fakeMap([]) as never, 1, 1)).toBeNull();
  });
});
