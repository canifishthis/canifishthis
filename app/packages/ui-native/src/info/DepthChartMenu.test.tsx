/** (T1910) A LAKE'S DEPTH CHARTS ON ITS FACTS MAP: "Depth chart" on the map's bar, the menu of small pictures, a chart laid on the map, its paper, and opening it. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Text } from "react-native";
import type { AccessPoint, DepthChart } from "@app/core";
import type { ItemId } from "@app/data";
import { BackLayerContext } from "@app/ui";
import { LIGHT } from "../theme";

vi.mock("../MiniMap", () => ({
  MiniMap: (p: Record<string, unknown>) => <Text testID="mini-map">{JSON.stringify({ scan: p.scan ?? null, fit: p.fit ?? null, lock: p.lockTo, info: !!p.info, height: p.height })}</Text>,
}));
const open = vi.fn(), had = vi.fn();
vi.mock("./chartFile", () => ({ openDepthChart: (c: unknown) => open(c), chartFile: (name: string, url: string) => had(name, url), chartPicture: (_: string, url: string) => url }));
const { DepthMap } = await import("../InfoPanels");
const { SLOW_MS } = await import("./useChartOnMap");
beforeEach(() => { open.mockReset().mockResolvedValue(undefined); had.mockReset().mockImplementation(async (name: string) => `here/${name}`); });
afterEach(cleanup);

const Q = [[-120, 50.01], [-119.98, 50.01], [-119.98, 50], [-120, 50]] as const;
const LIST: DepthChart[] = [
  { sheet: "00000002", year: 1987, unit: "metres", regions: ["3"], corners: Q },
  { sheet: "00000001", year: 1960, unit: "feet", regions: ["3"], corners: null },
];
const ACCESS: AccessPoint[] = [{ kind: "launch", lon: -119.99, lat: 50.005, name: "Launch", source: "rec", camp_sites: null, possibly_private: null }];
const LOCK = { box: [-120.1, 49.9, -119.9, 50.1], minZoom: 9 } as const;
const lake = (list: readonly DepthChart[] | null = LIST, asked = 0) => (
  <DepthMap testID="info-depth-map" at={{} as never} theme="light" palette={LIGHT} camera={{ lon: -119.99, lat: 50, zoom: 12 }} sections={[1 as never]} lakes={null}
                   label="map" name="Test Lake" chartsAsked={asked} height={240} page={600} access={ACCESS} box={[-120, 50, -119.98, 50.01]} lockTo={LOCK}
                   charts={list && { item: "wbk:11" as ItemId, list, url: (f) => `https://x/charts/${f}` }} />
);
const mount = (list?: readonly DepthChart[] | null) => render(lake(list));
const map = () => JSON.parse(screen.getByTestId("mini-map").textContent!);
const press = (id: string) => act(async () => { fireEvent.click((screen.queryByTestId(`depth-charts-${id}`) ?? screen.getByTestId("facts-map-chart"))); });
const name = (id: string) => screen.getByTestId(`depth-charts-${id}`).getAttribute("aria-label");

describe("the depth charts' menu", () => {
  it("a lake with no chart shows nothing of it", () => {
    mount(null);
    expect(screen.queryByTestId("facts-map-chart")).toBeNull();
    expect(map()).toEqual({ scan: null, fit: null, lock: LOCK, info: true, height: 240 });
  });

  it("(T2211) \"Chart\" on the bar lays the newest chart at once, the list under it: the map takes the page's height and leaves the lake's hold; Done puts both back", async () => {
    mount();
    expect(screen.getByTestId("facts-map-chart").textContent).toBe("Chart");
    expect(map().fit).toBeNull();                                  // nothing moves before the reader asks
    await press("open");
    expect(screen.getByTestId("depth-charts-menu").textContent).toBe("Depth chartsDoneMap onlyno scan1987metres1960file onlyOpen the chartWhite paper");
    expect(map()).toMatchObject({ scan: { key: "00000002" }, height: 600, lock: { minZoom: 5 }, fit: { bbox: [-120, 50, -119.98, 50.01] } });
    expect(screen.queryByTestId("facts-map-bar")).toBeNull();      // the menu has its place
    await press("none");
    await press("done");
    expect(map()).toMatchObject({ height: 240, lock: LOCK, fit: { bbox: null, camera: { zoom: 12 } } });
  });

  // MUTATION PIN (T2211): a lake with one chart opened a list of one, "Map only" chosen
  it("(T2211) one chart: it is laid and no list opens; pressed again the list is there. None with a place: the list alone", async () => {
    const one = mount([LIST[0]!]);
    await press("open");
    expect([map().scan.key, screen.queryByTestId("depth-charts-menu")]).toEqual(["00000002", null]);
    await act(async () => { fireEvent.click(screen.getByTestId("facts-map-chart")); });
    expect(screen.getByTestId("depth-charts-menu")).toBeTruthy();
    one.unmount();
    mount([LIST[1]!]);
    await press("open");
    expect([map().scan, !!screen.getByTestId("depth-charts-menu"), open.mock.calls.length]).toEqual([null, true, 0]);
  });

  it("(T2144) the \"Depth charts\" link on the page opens the same menu, again after Done; nothing opens by itself", async () => {
    // MUTATION: the first drawing counted as a press; a second press after Done ignored
    const { rerender } = render(lake(LIST, 3));
    expect(screen.queryByTestId("depth-charts-menu")).toBeNull();
    await act(async () => { rerender(lake(LIST, 4)); });
    expect(screen.getByTestId("depth-charts-menu")).toBeTruthy();
    await press("done");
    expect(screen.queryByTestId("depth-charts-menu")).toBeNull();
    await act(async () => { rerender(lake(LIST, 5)); });
    expect(screen.getByTestId("depth-charts-menu")).toBeTruthy();
  });

  it("a chart is laid on the map at its place, its white paper on; the paper off brings the launch marks back", async () => {
    mount();
    await press("open");
    await press("00000002");
    expect(screen.getByTestId("depth-charts-00000002").getAttribute("aria-checked")).toBe("true");
    expect(map()).toMatchObject({ info: false, scan: { key: "00000002", image: "here/map/00000002.webp", far: "here/far/00000002.webp", corners: Q, paper: true },
                                  fit: { bbox: [-120, 50, -119.98, 50.01] } });
    await press("paper");
    expect(map()).toMatchObject({ info: true, scan: { paper: false } });
    await press("done");
    // (T2104) Done with a chart on: the map is its own height again, the chart still on it
    expect([name("open"), map().height, map().scan === null]).toEqual(["Depth charts: 1987, metres", 240, false]);
    await press("off");
    expect([map().scan, screen.queryByTestId("depth-charts-open"), !!screen.getByTestId("facts-map-chart")]).toEqual([null, null, true]);
  });

  it("(T2197) Map and Satellite take a laid chart off; Chart, pressed with one on, opens the menu again", async () => {
    mount();
    await press("open"); await press("00000002"); await press("done");
    await act(async () => { fireEvent.click(screen.getByTestId("facts-map-chart")); });
    expect(screen.getByTestId("depth-charts-menu")).toBeTruthy();
    await press("done");
    await act(async () => { fireEvent.click(screen.getByTestId("facts-map-map")); });
    expect([map().scan, screen.getByTestId("facts-map-chart").getAttribute("aria-checked")]).toEqual([null, "false"]);
  });

  it("\"Open the chart\" opens the whole chart; one that does not come is said", async () => {
    mount();
    await press("open");
    await press("00000002");
    expect(name("read")).toBe("Open the chart: 1987, metres");
    await press("read");
    expect(open).toHaveBeenCalledWith({ sheet: "00000002", url: "https://x/charts/pdf/00000002.pdf", title: "1987, metres" });
    open.mockRejectedValue(new Error("no line"));
    await press("read");
    expect(screen.getByTestId("depth-charts-failed").textContent).toContain("The chart did not load. Check your connection and try again.");
  });

  it("a chart's pictures that do not come: the map stays as it is and the menu says so; a tap tries again", async () => {
    mount();
    had.mockRejectedValue(new Error("no line"));
    await press("open");
    expect(map()).toMatchObject({ scan: null, info: true });
    expect(screen.getByTestId("depth-charts-failed").textContent).toContain("The chart did not load. Check your connection and try again.");
    had.mockImplementation(async (name: string) => `here/${name}`);
    await press("00000002");
    expect([map().scan.key, screen.queryByTestId("depth-charts-failed")]).toEqual(["00000002", null]);
  });

  // MUTATION PIN (T2211): on a weak line the button turned black and nothing was said
  it("(T2211) one chart that is slow to come: the list opens and says so, and stays once the chart is laid: the map never jumps open and shut", async () => {
    const come: (() => void)[] = [];
    had.mockImplementation((name: string) => new Promise((r) => { come.push(() => r(`here/${name}`)); }));
    mount([LIST[0]!]);
    await press("open");
    expect(screen.queryByTestId("depth-charts-menu")).toBeNull();
    await act(async () => { await new Promise((r) => setTimeout(r, SLOW_MS + 50)); });
    expect(screen.getByTestId("depth-charts-00000002").textContent).toContain("opening");
    await act(async () => { come.forEach((c) => c()); });
    expect([map().scan.key, !!screen.queryByTestId("depth-charts-menu"), map().height]).toEqual(["00000002", true, 600]);
  });

  it("what comes late is dropped when the reader has moved on", async () => {
    let come = () => {};
    had.mockImplementation((name: string) => new Promise((r) => { come = () => r(`here/${name}`); }));
    mount();
    await press("open");
    await press("00000002");
    expect(screen.getByTestId("depth-charts-00000002").textContent).toBe("1987opening");
    await press("none");
    await act(async () => { come(); });
    expect(map().scan).toBeNull();
    expect(screen.getByTestId("depth-charts-00000002").textContent).toBe("1987metres");
  });

  it("the camera is sent once per thing shown: opening and shutting the menu leaves the reader's own zoom", async () => {
    mount();
    await press("open");
    await press("00000002");
    const key = map().fit.key;
    await press("done");
    expect([map().fit.key, map().height]).toEqual([key, 240]);
    await press("open");
    expect([map().fit.key, map().height]).toEqual([key, 600]);
  });

  it("a chart with no sure place is never laid on the map: a tap opens it as a file", async () => {
    mount();
    await press("open");
    expect(name("00000001")).toBe("1960, feet, file only");
    await press("none");
    await press("00000001");
    expect(open).toHaveBeenCalledWith({ sheet: "00000001", url: "https://x/charts/pdf/00000001.pdf", title: "1960, feet" });
    expect(map().scan).toBeNull();
  });

  it("back shuts the menu and leaves the chart on", async () => {
    let back: (() => void) | null = null;
    const layers = { register: (f: () => void) => { back = f; return () => { back = null; }; } };
    render(<BackLayerContext.Provider value={layers as never}>{lake()}</BackLayerContext.Provider>);
    expect(back).toBeNull();
    await press("open");
    await press("00000002");
    act(() => back!());
    expect([screen.queryByTestId("depth-charts-menu"), back, map().scan.key]).toEqual([null, null, "00000002"]);
  });
});
