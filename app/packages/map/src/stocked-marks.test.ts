/** (T200) The stocked lakes' badges: one per lake in the newest-first order, every image they name is made, the "?" only on a likely lake. */
import { describe, expect, it } from "vitest";
import { STOCK_RECENCY, STOCKED_NEAR_Z } from "@app/core";
import type { StockedMapMark } from "./map-props";
import { STOCKED_CLUSTER, STOCKED_LAYER_IDS, stockedData, stockedGroupData, stockedGroupLayers, stockedGroupZoom, stockedHit, stockedImages, stockedLayers } from "./stocked-marks";
import { STYLE_META } from "./style";

const mark = (over: Partial<StockedMapMark> = {}): StockedMapMark => ({ lon: -120.5, lat: 50.5, sid: 11, band: "season", size: "big", likely: false, counted: true, ...over });
type F = { geometry: { coordinates: number[] }; properties: Record<string, unknown> };
const features = (ms: StockedMapMark[], theme = "light") => stockedData(ms, theme).features as F[];
const image = (id: string, theme = "light") => stockedImages(theme).find((i) => i.id === id)!;

describe("(T200) the stocked lakes' badges", () => {
  it("one point per lake, in the order handed; none without marks", () => {
    const got = features([mark(), mark({ sid: 20, band: "recent", size: "tiny", likely: true, lon: -123, lat: 49 })]);
    expect(got.map((f) => [f.geometry.coordinates, f.properties.sid, f.properties.order, f.properties.badge])).toEqual([
      [[-120.5, 50.5], 11, 0, "t200-stk-light-season-big"], [[-123, 49], 20, 1, "t200-stk-light-recent-tiny-likely"]]);
    expect([stockedData(null, "light").features, stockedData([], "light").features]).toEqual([[], []]);
  });

  it("every image a mark can name is made, in every theme", () => {
    for (const theme of Object.keys(STYLE_META.themes)) {
      const made = new Set(stockedImages(theme).map((i) => i.id));
      const all = STOCK_RECENCY.flatMap(({ band }) => (["big", "small", "tiny"] as const).flatMap((size) => [true, false].map((likely) => mark({ band, size, likely }))));
      expect(features(all, theme).flatMap((f) => [f.properties.dot, f.properties.badge]).filter((id) => !made.has(id as string))).toEqual([]);
      expect(made.has(stockedGroupLayers(theme)[0]!.layout["icon-image"])).toBe(true);
    }
  });

  it("the picture says the size, the colour and the doubt: no two of them are the same picture", () => {
    const seen = stockedImages("light").map((i) => Array.from(i.data).join());
    expect(new Set(seen).size).toBe(seen.length);
    const plain = image("t200-stk-light-season-small"), likely = image("t200-stk-light-season-small-likely");
    expect([plain.width, plain.height, plain.pixelRatio, plain.data.length]).toEqual([78, 78, 3, 78 * 78 * 4]);
    // the doubt changes the corner alone: the left half is the same
    const left = (d: Uint8Array) => Array.from({ length: 78 }, (_, y) => d.slice(y * 78 * 4, y * 78 * 4 + 36 * 4).join());
    expect(left(likely.data)).toEqual(left(plain.data));
  });

  it("a tap answers the lake and the point on it, or the group and where it stands (a phone may hand its id as text)", () => {
    const at = { type: "Point", coordinates: [-120, 50] }, TAP = { lat: 50, lon: -120 };
    for (const cluster_id of [7, "7"]) expect(stockedHit([{ properties: { cluster_id, point_count: 3 }, geometry: at }], TAP)).toEqual({ clusterId: 7, lat: 50, lon: -120 });
    expect(stockedHit([{ properties: { sid: 11, lat: 50.5, lon: -120.5 } }, { properties: { sid: 20, lat: 1, lon: 1 } }], TAP)).toEqual({ sid: 11, lat: 50.5, lon: -120.5 });
    expect([stockedHit([], TAP), stockedHit([{ properties: null }], TAP)]).toEqual([null, null]);
  });

  it("of two marks in reach the nearest to the finger, not the badge drawn on top; on one spot the top one", () => {
    const badge = { properties: { sid: 1, lat: 50, lon: -120 } }, square = { properties: { sid: 2, lat: 50, lon: -119.99 } }, north = { properties: { sid: 3, lat: 50.008, lon: -120 } };
    const sid = (fs: readonly { properties: Record<string, unknown> }[], lat: number, lon: number) => (stockedHit(fs, { lat, lon }) as { sid: number }).sid;
    expect([sid([badge, square], 50, -119.991), sid([square, badge], 50, -119.998), sid([badge, { properties: { ...badge.properties, sid: 9 } }], 50, -120)]).toEqual([2, 1, 1]);
    // a degree east is shorter on the ground than a degree north: 0.01 east is nearer than 0.008 north
    expect(sid([north, square], 50, -120)).toBe(2);
  });

  it("far out the groups alone, close up the lakes alone: they change over at one zoom, by which every group has parted", () => {
    expect(stockedLayers().map((l) => [l.id, l.minzoom])).toEqual([
      ["t200-stocked-dot", STOCKED_NEAR_Z], ["t200-stocked-badge", STOCKED_NEAR_Z], ["t200-stocked-likely", STOCKED_NEAR_Z]]);
    expect(stockedGroupLayers("light").map((l) => [l.id, l.maxzoom])).toEqual([["t200-stocked-group", STOCKED_NEAR_Z]]);
    expect([STOCKED_CLUSTER.clusterMaxZoom, stockedGroupZoom(STOCKED_CLUSTER.clusterMaxZoom + 1) > STOCKED_NEAR_Z]).toEqual([STOCKED_NEAR_Z - 1, true]);
    expect([...STOCKED_LAYER_IDS].sort()).toEqual([...stockedLayers(), ...stockedGroupLayers("light")].map((l) => l.id).sort());
  });

  it("a lake that is only likely never stands as a plain square: its badge with the ? always shows, and nothing else marks it", () => {
    const of = Object.fromEntries(stockedLayers().map((l) => [l.id, l]));
    const likely = ["==", ["get", "likely"], true];
    expect([of["t200-stocked-dot"]!.filter, of["t200-stocked-badge"]!.filter, of["t200-stocked-likely"]!.filter]).toEqual([["!", likely], ["!", likely], likely]);
    expect([of["t200-stocked-likely"]!.layout["icon-allow-overlap"], (of["t200-stocked-badge"]!.layout as Record<string, unknown>)["icon-allow-overlap"]]).toEqual([true, undefined]);
    // the newest is drawn last among the squares (on top), and takes the room first among the badges
    expect([of["t200-stocked-dot"]!.layout["symbol-sort-key"], of["t200-stocked-badge"]!.layout["symbol-sort-key"]]).toEqual([["-", 0, ["get", "order"]], ["get", "order"]]);
  });

  it("only the lakes that count are in the numbers", () => {
    const got = stockedGroupData([mark(), mark({ sid: 20, counted: false }), mark({ sid: 30 })]).features as F[];
    expect(got.map((f) => f.properties.sid)).toEqual([11, 30]);
    expect([stockedGroupData(null).features, stockedGroupData([mark({ counted: false })]).features]).toEqual([[], []]);
  });
});
