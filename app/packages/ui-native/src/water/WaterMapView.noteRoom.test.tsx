/** (T2211) "No entry or no fishing" lies on the map's foot: on a low map the river is framed above it, and stays so once the line is gone. */
import { afterEach, describe, expect, it, vi } from "vitest";
// react-native-web reads a view's layout from a ResizeObserver and the offsets; jsdom has neither
const H = vi.hoisted(() => ({ top: 96, height: 38 }));
vi.hoisted(() => {
  (window as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    constructor(private cb: (e: { target: Element }[]) => void) {}
    observe(el: Element) { queueMicrotask(() => this.cb([{ target: el }])); }
    unobserve() {} disconnect() {}
  };
});
import { act, cleanup, render, waitFor } from "@testing-library/react";
import type { ItemId } from "@app/data";
import type { MapProps } from "@app/map";
import { coverRoom, fitCameraIn } from "@app/core";
import { openRegsFixture } from "@app/data/release/node";
import { LIGHT } from "../theme";

const seen = vi.hoisted(() => ({ props: null as (MapProps & { onClosedLand?: (on: boolean) => void }) | null }));
vi.mock("../MapScreen", () => ({ MapScreen: (p: never) => { seen.props = p; return null; } }));
const { WaterMapView } = await import("./WaterMapView");

Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get: () => H.height });
Object.defineProperty(HTMLElement.prototype, "offsetTop", { configurable: true, get(this: HTMLElement) { return this.dataset.testid === "map-note" ? H.top : 0; } });
afterEach(() => { cleanup(); seen.props = null; });

const MAP = { at: { atlas: "a", basemap: "b" } as never, theme: "light", camera: { lon: -122, lat: 49, zoom: 8 }, view: "plain" };
/** What the map is told to leave free at its foot: before the line, with it, and after it went. */
async function covers(top: number, height = 38) {
  H.top = top; H.height = height;
  render(<WaterMapView loader={openRegsFixture()} item={"gnis:8634" as ItemId} part={null} tapSid={null} palette={LIGHT} map={MAP as never} whole
                       onOpenWater={() => {}} onShowRegs={() => {}} onOtherSection={() => {}} onCross={() => {}} />);
  await waitFor(() => expect(seen.props?.fit).toBeTruthy(), { timeout: 20_000 });
  const out = [seen.props!.fit!.cover], key = seen.props!.fit!.key;
  for (const on of [true, false]) { await act(async () => { seen.props!.onClosedLand!(on); }); await act(async () => { await new Promise((r) => setTimeout(r, 30)); }); out.push(seen.props!.fit!.cover); }
  expect(seen.props!.fit!.key).toBe(key);
  return out;
}

describe("the closed land's line on a water's map", () => {
  it("a map 162 high: the river is framed above the line, also after it went, or the two would take turns", async () => {
    const cover = { top: 0, sheet: 0.41 };
    expect(await covers(96)).toEqual([undefined, cover, cover]);
  }, 30_000);
  it("twice the text size on a small phone, the line in two rows over most of the map: framed as before, never into the few px left over it", async () => {
    for (const top of [0, 20, 48, 76]) { expect(await covers(top, 66)).toEqual([undefined, undefined, undefined]); cleanup(); seen.props = null; }
  }, 60_000);
  it("the most room it takes costs the river under two zoom steps on a low map, where the 0.8 of two rows costs seven", () => {
    const river = [-122.1, 49.08, -121.95, 49.13] as const, W = 360, h = 150, pad = 18;
    const zoom = (sheet: number | null) => fitCameraIn(river, 20, W, h, coverRoom(sheet === null ? null : { top: 0, sheet }, h, pad)).zoom;
    expect(zoom(null) - zoom(0.45)).toBeLessThan(2);
    expect(zoom(null) - zoom(0.8)).toBeGreaterThan(6);
  });
  it("a map with room: framed as before", async () => {
    // 500: where this test puts the line on its own map, in px; no value of the release
    expect(await covers(500)).toEqual([undefined, undefined, undefined]);
  }, 30_000);
});
