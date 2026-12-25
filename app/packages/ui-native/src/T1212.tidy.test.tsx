/**
 * T1212 (owner 2026-11-26: "do tiday with the attribution moved to botton corner now") — OPTION A, "TIDY": the map's
 * controls on one 16 px / 44 px grid. On a phone-wide window the web map draws no + / − and the rail starts level with the
 * day (8 px under the bar, 16 px in); a wide window keeps the zoom stack and the rail under it. The Conditions horizons are
 * 44 px like the day chip and the rail. (T1431) The © is not in the floating line: it stands in the row over it (`@app/map` `footRow`).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { LayoutWidthContext } from "@app/ui";
import { LIGHT } from "./theme";

const mapProps: { last: Record<string, unknown> | null } = { last: null };
vi.mock("@app/map", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Map: (p: Record<string, unknown>) => { mapProps.last = p; return null; },
}));
const { MapScreen } = await import("./MapScreen");
const { creditsBottom, creditsCeiling, keyCardMax, KeyOver, KeyRoomContext, mapBottomInset, topControlsFoot } = await import("./shell/FootLine");
const { MapKeyCard } = await import("./shell/MapKey");
const { creditsRowHeight, scaleFoot, MAP_GEOMETRY } = await import("@app/map");
const { MAP_EDGE } = await import("./theme");
const { Text } = await import("./Text");
const { MapLegend } = await import("./shell/MapLegend");

afterEach(cleanup);

const BASE = {
  at: { atlas: "a", basemap: "b" } as never, palette: LIGHT, theme: "light", view: "plain",
  camera: { lon: -122, lat: 49, zoom: 8 } as never, onLayers: () => {}, insetTop: 60,
};
const at = (width: number, el: React.ReactElement) => <LayoutWidthContext.Provider value={width}>{el}</LayoutWidthContext.Provider>;
const rail = () => { const s = (screen.getByTestId("map-rail-column") as HTMLElement).style; return [s.top, s.right]; };

describe("T1212 the rail on the grid, and + / − for wide windows only", () => {
  it("phone-wide (320, 412, 899): no + / −; the rail 8 px under the bar (level with the day), 16 px in", () => {
    for (const w of [320, 412, 899]) {
      render(at(w, <MapScreen {...BASE} />));
      expect([w, mapProps.last?.zoomButtons, ...rail()]).toEqual([w, false, "68px", "16px"]);
      cleanup();
    }
  });

  it("a tablet or desktop window keeps the web's zoom stack, and the rail stays under it (107 px, 16 px in: T1655's 44 px + / −)", () => {
    for (const w of [900, 1440]) {
      render(at(w, <MapScreen {...BASE} />));
      // (T1655, owner 2026-12-19 "i dont like how +/- buttons are different size to other map controls") the stack is two 44 px buttons
      // 8 px under the bar, 16 px in: the rail starts 8 + 91 + 8 under the bar (60 px here), on the same 16 px edge
      expect([w, mapProps.last?.zoomButtons, ...rail()]).toEqual([w, true, "167px", "16px"]);
      cleanup();
    }
  });
});

describe("T1189 the map's bottom inset stands its scale bar above the floating line", () => {
  it("desktop (no foot bar, inset 0): at least the line's own height, so the scale bar clears the picker; a phone keeps the foot's inset", () => {
    expect([mapBottomInset(true, 0, 54), mapBottomInset(true, 0, 0), mapBottomInset(true, 40, 54)]).toEqual([54, 0, 54]);
    expect([mapBottomInset(false, 182, 54), mapBottomInset(false, 0, 54), mapBottomInset(false, 54, 0)]).toEqual([182, 0, 54]);
  });
});

describe("(T1532, T1534 A; review of PR 839) the map's credits row", () => {
  it("a phone or tablet: over the whole foot (the bar, the mode's card, the open key); a desktop: over the bar only, never lifted by a floating card", () => {
    expect([creditsBottom(false, 300, 54), creditsBottom(false, 54, 54)]).toEqual([300, 54]);
    expect([creditsBottom(true, 300, 54), creditsBottom(true, 0, 0)]).toEqual([54, 0]);
  });
});

describe("(T1532) the credits' ceiling: the Conditions Flow key open on a phone 360 wide at text 1.3", () => {
  // measured on the Mapbox phone (kw-1.3): the map's area 670 dp, the bar's foot 60, Conditions' corner empty (0); the open key 344 dp
  // and its gap, over the day tiles and the bar (240)
  const area = 670, bar = 60, over = 344 + 8, rest = 240;
  it("the scale ends under the bar, its label grown with the text; the ceiling leaves the whole credits row MAP_EDGE under it", () => {
    const top = scaleFoot(bar, 0, 1.3);
    expect(top).toBe(Math.ceil(bar + MAP_GEOMETRY.cornerTop + 15 * 1.3 + 2 + 7));
    expect(creditsCeiling(area, top)).toBe(area - top - MAP_EDGE - creditsRowHeight());
    expect(creditsCeiling(0, top)).toBeUndefined();
    // the rail (locate, Layers) reaches lower than the scale: the row's "i" at its right end stays under the rail too
    expect([topControlsFoot(top, 203), topControlsFoot(top, 0)]).toEqual([203, top]);
  });
  it("the key's card is capped so the foot reaches the ceiling and no higher: the credits row sits right over the card, under the scale", () => {
    const ceiling = creditsCeiling(area, scaleFoot(bar, 0, 1.3))!;
    const max = keyCardMax(ceiling, rest + over, over)!;
    expect(rest + over).toBeGreaterThan(ceiling);                        // uncapped, the logo stood on the scale bar
    const foot = rest + max + 8;
    expect(foot).toBeLessThanOrEqual(ceiling);
    expect(area - foot - creditsRowHeight()).toBeGreaterThanOrEqual(scaleFoot(bar, 0, 1.3) + MAP_EDGE);
    // the cap is the same whatever the card's height now (capped or not), so it never ratchets down
    expect(keyCardMax(ceiling, rest + max + 8, max + 8)).toBe(max);
    // text 1: the same key fits, no cap below its height
    expect(keyCardMax(creditsCeiling(area, scaleFoot(bar, 0, 1))!, rest + 290, 290)).toBeGreaterThanOrEqual(282);
  });
  it("capped, the card keeps its frame and scrolls inside (the words whole, never cut); no room given, no scroll", () => {
    render(<KeyRoomContext.Provider value={{ max: 285 }}><KeyOver card={<MapKeyCard palette={LIGHT} rows={[[<Text key="w">Very low</Text>]]} />} /></KeyRoomContext.Provider>);
    expect((screen.getByTestId("map-key-card") as HTMLElement).style.maxHeight).toBe("285px");
    expect(screen.getByTestId("map-key-scroll").textContent).toContain("Very low");
    cleanup();
    render(<KeyOver card={<MapKeyCard palette={LIGHT} rows={[[<Text key="w">Very low</Text>]]} />} />);
    expect(screen.queryByTestId("map-key-scroll")).toBeNull();
  });
});

describe("T1212 the © rule and the key agree; the key chip is on the 16 px edge", () => {
  const col = (over: Record<string, unknown>) => ({
    flowParam: "discharge", horizon: 0, mm: { onConditions: false }, cond: { marks: [] }, gearMarked: true, regsLayer: "standard",
    salmonOffered: true, statusOk: true, salmonFacts: null, setRegsLayer: () => {}, isolated: null, isolate: () => {},
    layers: { water: { drawn: "regulations", legend: [], keyWords: [] }, effective: { groups: { obstacles: false } } }, ...over,
  }) as never;
  it("the floating line is drawn exactly while the regulations are drawn and the index is in (the © then is its last cell, phone width)", () => {
    for (const [statusOk, drawn, line] of [[true, "regulations", true], [false, "regulations", false], [true, "lakes", false]] as const) {
      render(at(412, <MapLegend col={col({ statusOk, layers: { water: { drawn, legend: [], keyWords: [] }, effective: { groups: { obstacles: false } } } })}
                                conditions={false} palette={LIGHT} theme="light" mapDay={null} />));
      expect([statusOk, drawn, screen.queryByTestId("map-key-chip") !== null]).toEqual([statusOk, drawn, line]);
      if (line) {
        const el = screen.getByTestId("foot-line") as HTMLElement;
        // (T2007) from edge to edge: the credits have their own row above the line; the Key's bars start 16 px in
        expect([el.style.paddingLeft, el.style.paddingRight, screen.getByTestId("map-key-chip").style.paddingLeft]).toEqual(["", "", "16px"]);
      }
      cleanup();
    }
  });
});

describe("T1212 the walkthrough's day step points at the chip and says it is tapped", () => {
  it("the chip registers the 'days' target; the step's words name the tap, not the arrows", async () => {
    const { CoachContext } = await import("./CoachMarks");
    const { MapDayStrip } = await import("./DayCalendar");
    const { guideSteps } = await import("@app/core");
    const set = vi.fn();
    render(<CoachContext.Provider value={{ set } as never}>
      <MapDayStrip palette={LIGHT} day={null} onDay={() => {}} onOpen={() => {}} />
    </CoachContext.Provider>);
    const days = set.mock.calls.filter((c) => c[0] === "days" && c[1] !== null);
    expect([days.length > 0, (days[0]?.[1] as Element | undefined)?.getAttribute?.("data-testid")]).toEqual([true, "map-day"]);
    const step = guideSteps("app").find((s) => s.key === "days");
    expect(step?.body).toBe("Tap the day to pick another day for the map and every page.");
  });
});

