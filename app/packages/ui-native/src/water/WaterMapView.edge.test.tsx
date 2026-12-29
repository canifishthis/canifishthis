/**
 * (T2120, ui-ios-swipe) On an iPhone a water's Map tab lays a strip over the map's left edge, so the back swipe has no rival there; on
 * Android and the web there is none. What the recognisers do with it is the phone's to show (cloud-mac-checks.md).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Platform } from "react-native";
import type { ItemId } from "@app/data";
import { EDGE_BACK, edgeBackStarts } from "@app/core";
import type { MapProps } from "@app/map";
import { openRegsFixture } from "@app/data/release/node";
import { LayoutWidthContext, WindowWidthContext } from "@app/ui";
import { LIGHT, MAP_EDGE } from "../theme";
import { EdgeStrip as WebStrip } from "../EdgeStrip.web";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: (_: MapProps) => <i data-testid="the-map" /> }));
vi.mock("../EdgeStrip", () => import("../EdgeStrip.native"));
const { WaterMapView } = await import("./WaterMapView");

const OS = Platform.OS;
const as = (os: string) => { (Platform as { OS: string }).OS = os; };
afterEach(() => { cleanup(); as(OS); });

const MAP = { at: { atlas: "a", basemap: "b" } as never, theme: "light" as const, camera: { lon: -122, lat: 49, zoom: 8 }, view: "plain" as const };
/** `width`: the page's; `window`: its window's, wider where the page is a computer's pane */
async function strip(os: string, width = 390, window = width) {
  as(os);
  render(<WindowWidthContext.Provider value={window}><LayoutWidthContext.Provider value={width}><WaterMapView loader={openRegsFixture()} item={"gnis:8634" as ItemId} part={0} tapSid={null} palette={LIGHT} map={MAP as never} whole={false}
                       onWhole={() => {}} onOpenWater={() => {}} onShowRegs={() => {}} onOtherSection={() => {}} onCross={() => {}} onPart={() => {}} /></LayoutWidthContext.Provider></WindowWidthContext.Provider>);
  const map = await screen.findByTestId("the-map"), s = screen.queryByTestId("map-edge-strip");
  const at = s && { left: s.style.left, width: s.style.width, inPane: s.parentElement!.contains(map),
                    over: !!(map.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING) };
  cleanup();
  return at;
}

describe("(T2120) the edge strip over a water's map", () => {
  it("iPhone: over the map, at its left edge, as wide as the map's margin; Android: none", async () => {
    expect([await strip("ios"), await strip("android")])
      .toEqual([{ left: "0px", width: `${MAP_EDGE}px`, inPane: true, over: true }, null]);
  });

  it("a map that does not begin at the window's left edge has none: a phone held sideways, a tablet's split, a pane", async () => {
    const tall = vi.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(400);
    // fixed by the window sizes handed in, not by the release
    try { expect([await strip("ios", 800), await strip("ios", 1100), await strip("ios", 600, 1280)]).toEqual([null, null, null]); } finally { tall.mockRestore(); }
  });

  it("the strip lies inside the zone where a back swipe may start", () => {
    expect([MAP_EDGE <= EDGE_BACK.zone, edgeBackStarts(MAP_EDGE)]).toEqual([true, true]);
  });

  it("the web draws none", () => { expect(WebStrip()).toBeNull(); });
});
