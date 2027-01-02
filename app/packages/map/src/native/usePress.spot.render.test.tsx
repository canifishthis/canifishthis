/**
 * (T1427, staging report 2026-12-05: a saved spot's dot did not answer a tap on the map) A TAP ON A
 * SAVED SPOT'S DOT OPENS ITS SPOT, on the phone map (`usePress`, the Mapbox binding's `onPress`). The dot the map DREW under
 * the finger answers first (`spotDrawnUnder`): the marks' own 44 px measure (`spotUnder`) is taken at the zoom the camera last
 * settled at, and a camera not at rest since a zoom left that zoom stale, so a tap on the dot found nothing and fell through
 * to the water under it. The measure still answers when nothing is drawn there (a query that failed or found no dot).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { spotMarkers, type SpotPoint } from "@app/core";
import { spotDrawnUnder } from "../spots";
import type { Live } from "./live";
import { SPOT_FACE, SPOT_TEXT } from "./spot-marks";
import { STOCKED_GROUP, STOCKED_NAME } from "../stocked-marks";
import { usePress } from "./usePress";

afterEach(cleanup);

const SPOT: SpotPoint = { id: "s1", lat: 49.0974, lon: -121.9675, title: "Tamihi run" };

/** The phone map under test: its drawn spot dots (`drawn`, by layer), the marks placed at `settled` zoom, a tap at `tap`. */
function rig(drawn: (layers: readonly string[]) => object[], settled: number) {
  const calls: unknown[] = [];
  const marks = spotMarkers([SPOT], settled, null);
  const asked: string[][] = [];
  const map = { current: { queryRenderedFeatures: async (_box: unknown, o?: { layers?: string[] }) => {
    asked.push(o?.layers ?? []); return drawn(o?.layers ?? []);
  } } };
  const live = { cb: { current: { onMapPoint: (lat: number, lon: number) => calls.push(["map", lat, lon]) } },
                 rendered: { current: false } } as unknown as Live;
  const { result } = renderHook(() => usePress(live, {
    map: map as never, renderer: { easeTo: vi.fn() } as never, report: (e) => calls.push(["report", String(e)]),
    spotsAt: { current: { marks, zoom: settled } },
    spotsNow: { current: { points: [SPOT], selected: null, colours: { mark: "a", ground: "b" },
                           onOpen: (id: string) => calls.push(["open", id]), onList: () => calls.push(["list"]) } },
    infoMarked: { current: false }, numberSource: { current: null }, accessSource: { current: null },
    marksNow: { current: undefined }, pressMarkNow: { current: undefined }, pinsNow: { current: undefined }, signsNow: { current: false }, stockedNow: { current: null }, stockedSource: { current: null }, chartsNow: { current: null }, chartsSource: { current: null },
    setCallout: () => {},
  }));
  const tap = async (lon: number, lat: number) => {
    await act(async () => { await result.current.onPress({ nativeEvent: { point: [200, 300], lngLat: [lon, lat] } }); });
  };
  return { calls, asked, tap, marks };
}

/** ~0.0006° of longitude west of the spot, about 44 m: some 220 px off at zoom 18 (outside the 44 px measure), 4 px at zoom 12 */
const NEAR = { lon: SPOT.lon - 0.0006, lat: SPOT.lat };

describe("a tap on a spot's dot (phone map)", () => {
  it("the dot drawn under the finger opens its spot, though the settled zoom's measure misses it", async () => {
    // the marks were placed at zoom 18 (the camera's last rest); the reader has zoomed out since, and the dot is drawn under the tap
    const r = rig((layers) => (layers.includes(SPOT_FACE) ? [{ properties: { key: "spot:s1" } }] : []), 18);
    await r.tap(NEAR.lon, NEAR.lat);
    expect(r.calls).toEqual([["open", "s1"]]);
    expect(r.asked[0]).toEqual([SPOT_FACE, SPOT_TEXT]);
  });

  it("the lift (the tap's early cue) asks the same: a drawn dot cues no water under it; with none drawn the water is cued", async () => {
    const lift = async (drawn: (layers: readonly string[]) => object[]) => {
      const cued: unknown[] = [];
      const map = { current: { queryRenderedFeatures: async (_b: unknown, o?: { layers?: string[] }) => drawn(o?.layers ?? []),
                               unproject: async () => [NEAR.lon, NEAR.lat] } };
      const live = { cb: { current: { onPressStart: (...a: unknown[]) => cued.push(a), onPressFeature: () => {} } },
                     rendered: { current: true } } as unknown as Live;
      const { result } = renderHook(() => usePress(live, {
        map: map as never, report: () => {},
        renderer: { easeTo: vi.fn(), press: async () => ({ layer: "stream", id: 7 }), pressObstacle: async () => false } as never,
        spotsAt: { current: { marks: spotMarkers([SPOT], 18, null), zoom: 18 } },
        spotsNow: { current: { points: [SPOT], selected: null, colours: { mark: "a", ground: "b" }, onOpen: () => {}, onList: () => {} } },
        infoMarked: { current: false }, numberSource: { current: null }, accessSource: { current: null },
        marksNow: { current: undefined }, pressMarkNow: { current: undefined }, pinsNow: { current: undefined }, signsNow: { current: false }, stockedNow: { current: null }, stockedSource: { current: null }, chartsNow: { current: null }, chartsSource: { current: null },
        setCallout: () => {},
      }));
      await act(async () => { result.current.onTapUp(200, 300); });
      await act(async () => {});
      return cued.length;
    };
    expect(await lift((layers) => (layers.includes(SPOT_FACE) ? [{ properties: { key: "spot:s1" } }] : []))).toBe(0);
    expect(await lift(() => [])).toBe(1);
  });

  it("nothing drawn there: the measure answers — on the mark it opens; off it the tap is the map's", async () => {
    const on = rig(() => [], 12);
    await on.tap(SPOT.lon, SPOT.lat);
    const off = rig(() => [], 18);
    await off.tap(NEAR.lon, NEAR.lat);
    expect([on.calls, off.calls]).toEqual([[["open", "s1"]], [["map", NEAR.lat, NEAR.lon]]]);
  });

  it("a failed query is reported and the measure still answers", async () => {
    const r = rig(() => { throw new Error("no style"); }, 12);
    await r.tap(SPOT.lon, SPOT.lat);
    expect(r.calls).toEqual([["report", "Error: no style"], ["open", "s1"]]);
  });
});

describe("(T200) a tap on the stocked lakes (phone map)", () => {
  async function tapOn(feature: object, handle: object | null, stocked: readonly object[] = [{}], named: readonly object[] = []) {
    const calls: unknown[] = [];
    const map = { current: { queryRenderedFeatures: async (_b: unknown, o?: { layers?: string[] }) => [...(o?.layers?.includes(STOCKED_GROUP) ? [feature] : []), ...(o?.layers?.includes(STOCKED_NAME) ? named : [])] } };
    const live = { cb: { current: { onPressFeature: (...a: unknown[]) => calls.push(["open", ...a]) } }, rendered: { current: true } } as unknown as Live;
    const { result } = renderHook(() => usePress(live, {
      map: map as never, report: (e) => calls.push(["report", String(e)]),
      renderer: { easeTo: (c: object) => calls.push(["ease", c]), press: async () => ({ layer: "stream", id: 7 }), pressObstacle: async () => null } as never,
      spotsAt: { current: { marks: [], zoom: 5 } }, spotsNow: { current: undefined },
      infoMarked: { current: false }, numberSource: { current: null }, accessSource: { current: null },
      marksNow: { current: undefined }, pressMarkNow: { current: undefined }, pinsNow: { current: undefined },
      signsNow: { current: false }, stockedNow: { current: stocked as never }, stockedSource: { current: handle as never }, chartsNow: { current: null }, chartsSource: { current: null }, setCallout: () => {},
    }));
    await act(async () => { await result.current.onPress({ nativeEvent: { point: [200, 300], lngLat: [-120, 50] } }); });
    return calls;
  }
  const GROUP = { properties: { cluster_id: 4 }, geometry: { type: "Point", coordinates: [-121, 51] } };
  it("a badge with a number zooms in to where it parts and opens no water; a lake alone opens", async () => {
    expect(await tapOn(GROUP, { getClusterExpansionZoom: async (id: number) => id + 2 })).toEqual([["ease", { lon: -121, lat: 51, zoom: 6.1 }]]);
    expect(await tapOn({ properties: { sid: 11, lat: 50.5, lon: -120.5 } }, null)).toEqual([["open", "lake", 11, 50.5, -120.5]]);
  });
  it("a tap between two lakes opens the one whose mark is there, not the one whose name is; on a name alone its own lake", async () => {
    const mark = { properties: { sid: 2, lat: 50.002, lon: -120 } }, name = { properties: { sid: 1, lat: 50.001, lon: -120 } };
    expect([await tapOn(mark, null, [{}], [name]), await tapOn({ properties: {} }, null, [{}], [name])]).toEqual([[["open", "lake", 2, 50.002, -120]], [["open", "lake", 1, 50.001, -120]]]);
  });
  it("with no stocked lakes on the map its layers are never asked for", async () => {
    expect(await tapOn(GROUP, null, [])).toEqual([["open", "stream", 7, 50, -120]]);
  });
  it("a group the map cannot ask is reported, and still opens no water", async () => {
    expect(await tapOn(GROUP, null)).toEqual([["report", "Error: stocked lakes: no handle on the tapped group's source t200-stocked-groups"]]);
  });
});

describe("spotDrawnUnder", () => {
  it("the first drawn feature whose mark is still drawn; none for a key no mark has or no key at all", () => {
    const marks = spotMarkers([SPOT], 12, null);
    expect([
      spotDrawnUnder([{ properties: { key: "spot:gone" } }, { properties: { key: "spot:s1" } }], marks)?.key,
      spotDrawnUnder([{ properties: { key: "spot:gone" } }], marks),
      spotDrawnUnder([{ properties: null }, {}], marks),
    ]).toEqual(["spot:s1", null, null]);
  });
});
