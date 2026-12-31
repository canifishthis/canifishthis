/** (T200) The stocked lakes' badges: one per lake in the newest-first order, every image they name is made, the "?" only on a likely lake. */
import { describe, expect, it } from "vitest";
import { STOCK_RECENCY, STOCKED_ALL_Z, STOCKED_NEAR_Z } from "@app/core";
import type { StockedMapMark } from "./map-props";
import { CHART_LAYER_IDS, CHART_NAME } from "./chart-marks";
import { GROUP_WIDTHS, markTaps, STOCKED_CLUSTER, STOCKED_LAYER_IDS, STOCKED_NAME, stockedData, stockedGroupData, stockedGroupLayers, stockedGroupZoom, stockedHit, stockedImages, stockedLayers } from "./stocked-marks";
import { STYLE_META } from "./style";

const mark = (over: Partial<StockedMapMark> = {}): StockedMapMark => ({ lon: -120.5, lat: 50.5, sid: 11, band: "season", size: "big", likely: false, counted: false, bigBand: null, ...over });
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
      expect(features(all, theme).flatMap((f) => [f.properties.dot, f.properties.badge, f.properties.quiet]).filter((id) => !made.has(id as string))).toEqual([]);
      const big = stockedGroupData(STOCK_RECENCY.map(({ band }) => mark({ counted: true, bigBand: band })), theme).features as F[];
      expect(big.filter((f) => !made.has(f.properties.badge as string))).toEqual([]);
      for (const l of stockedGroupLayers(theme).filter((l) => l.id.includes("group"))) {
        const [, name] = (l.layout as Record<string, unknown>)["icon-image"] as string[];
        expect(GROUP_WIDTHS.map((_, i) => `${name}${i + 1}`).filter((id) => !made.has(id))).toEqual([]);
      }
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

  it("(T2125) a tap asks the marks before the names: a name counts from its own mark, which may stand farther off than another lake's", () => {
    for (const ids of [STOCKED_LAYER_IDS, CHART_LAYER_IDS]) {
      const [marks, names] = markTaps(ids);
      expect(names).toEqual(ids.filter((id) => id === STOCKED_NAME || id === CHART_NAME));
      expect([names!.length, [...marks!, ...names!].sort()]).toEqual([1, [...ids].sort()]);
    }
  });

  it("of two marks in reach the nearest to the finger, not the badge drawn on top; on one spot the top one", () => {
    const badge = { properties: { sid: 1, lat: 50, lon: -120 } }, square = { properties: { sid: 2, lat: 50, lon: -119.99 } }, north = { properties: { sid: 3, lat: 50.008, lon: -120 } };
    const sid = (fs: readonly { properties: Record<string, unknown> }[], lat: number, lon: number) => (stockedHit(fs, { lat, lon }) as { sid: number }).sid;
    expect([sid([badge, square], 50, -119.991), sid([square, badge], 50, -119.998), sid([badge, { properties: { ...badge.properties, sid: 9 } }], 50, -120)]).toEqual([2, 1, 1]);
    // a degree east is shorter on the ground than a degree north: 0.01 east is nearer than 0.008 north
    expect(sid([north, square], 50, -120)).toBe(2);
  });

  it("(T2125) far out the numbers alone; then the counted lakes big or a number, the others a small square; close up every lake its badge", () => {
    expect(stockedLayers().map((l) => [l.id, l.minzoom, (l as { maxzoom?: number }).maxzoom])).toEqual([
      ["t2125-stocked-quiet", STOCKED_NEAR_Z, STOCKED_ALL_Z], ["t2125-stocked-quiet-likely", STOCKED_NEAR_Z, STOCKED_ALL_Z],
      ["t200-stocked-dot", STOCKED_ALL_Z, undefined], ["t200-stocked-badge", STOCKED_ALL_Z, undefined], ["t200-stocked-likely", STOCKED_ALL_Z, undefined]]);
    expect((stockedGroupLayers("light") as { id: string; minzoom?: number; maxzoom?: number }[]).map((l) => [l.id, l.minzoom, l.maxzoom])).toEqual([
      ["t2125-stocked-name", STOCKED_NEAR_Z, undefined], ["t2125-stocked-big", STOCKED_NEAR_Z, undefined],
      ["t2125-stocked-group-near", STOCKED_NEAR_Z, undefined], ["t200-stocked-group", undefined, STOCKED_NEAR_Z]]);
    expect([STOCKED_CLUSTER.clusterMaxZoom > STOCKED_ALL_Z, stockedGroupZoom(9) > 9]).toEqual([true, true]);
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

  it("a lake is in the one source or the other, never both: the counted ones in the numbers, with the big mark in the colour of its catchable fish, and their name", () => {
    const all = [mark({ counted: true, band: "season", size: "tiny", bigBand: "year", name: "Allison Lake" }), mark({ sid: 20 }), mark({ sid: 30, counted: true, bigBand: "season" })];
    const got = stockedGroupData(all, "light").features as F[];
    expect(got.map((f) => [f.properties.sid, f.properties.badge, f.properties.name])).toEqual([[11, "t200-stk-light-year-big", "Allison Lake"], [30, "t200-stk-light-season-big", undefined]]);
    expect(features(all).map((f) => f.properties.sid)).toEqual([20]);
    expect([stockedGroupData(null, "light").features, stockedGroupData([mark()], "light").features]).toEqual([[], []]);
  });
});
