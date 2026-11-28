/**
 * T1212 (owner 2026-11-26: "do tiday with the attribution moved to botton corner now") — OPTION A, "TIDY": the map's
 * controls on one 14 px / 44 px grid. On a phone-wide window the web map draws no + / − and the rail starts level with the
 * day (8 px under the bar, 14 px in); a wide window keeps the zoom stack and the rail under it. The Conditions horizons are
 * 44 px like the day chip and the rail. The © goes where `shell/FootLine.tsx` says (T1189: it is the floating line's last cell on a
 * phone: the map's © stands level with it, `footCreditsInset`; the old `mapCorner.ts` is gone).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { horizonChips, LayoutWidthContext } from "@app/ui";
import { LIGHT } from "./theme";

const mapProps: { last: Record<string, unknown> | null } = { last: null };
vi.mock("@app/map", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Map: (p: Record<string, unknown>) => { mapProps.last = p; return null; },
}));
const { MapScreen } = await import("./MapScreen");
const { footCreditsInset, mapBottomInset, FOOT_CELL } = await import("./shell/FootLine");
const { MapLegend } = await import("./shell/MapLegend");

afterEach(cleanup);

const BASE = {
  at: { atlas: "a", basemap: "b" } as never, palette: LIGHT, theme: "light", view: "plain",
  camera: { lon: -122, lat: 49, zoom: 8 } as never, onLayers: () => {}, insetTop: 60,
};
const at = (width: number, el: React.ReactElement) => <LayoutWidthContext.Provider value={width}>{el}</LayoutWidthContext.Provider>;
const rail = () => { const s = (screen.getByTestId("map-rail-column") as HTMLElement).style; return [s.top, s.right]; };

describe("T1212 the rail on the grid, and + / − for wide windows only", () => {
  it("phone-wide (320, 412, 899): no + / −; the rail 8 px under the bar (level with the day), 14 px in", () => {
    for (const w of [320, 412, 899]) {
      render(at(w, <MapScreen {...BASE} />));
      expect([w, mapProps.last?.zoomButtons, ...rail()]).toEqual([w, false, "68px", "14px"]);
      cleanup();
    }
  });

  it("a tablet or desktop window keeps the web's zoom stack, and the rail stays under it (84 px, 10 px in)", () => {
    for (const w of [900, 1440]) {
      render(at(w, <MapScreen {...BASE} />));
      expect([w, mapProps.last?.zoomButtons, ...rail()]).toEqual([w, true, "144px", "10px"]);
      cleanup();
    }
  });

  it("the Conditions horizons are 44 px, the rail's height (42 inside the strip's 1 px edge)", () => {
    render(at(412, <MapScreen {...BASE} horizons={{ chips: horizonChips(0), onPick: () => {} }} />));
    const cells = [...screen.getByTestId("map-horizons").children].map((s) => getComputedStyle(s.firstElementChild as Element).minHeight);
    expect(cells).toEqual(["42px", "42px", "42px"]);
  });

  it("the © inset reaches the map as given (MapProps.insetCredits), apart from the foot's", () => {
    render(at(412, <MapScreen {...BASE} insetBottom={54} insetCredits={0} />));
    expect([mapProps.last?.insetBottom, mapProps.last?.insetCredits]).toEqual([54, 0]);
  });
});

describe("T1189 the © is the floating line's last cell (shell/FootLine.tsx)", () => {
  it("level with the line's 44 px cell: the block under the line, plus half the room the 28 px chip leaves in it", () => {
    // a foot of 182 with a 54 px line over a 128 px bar: the chip stands 128 + 8 up; a line alone (54 of 54): 8 up
    expect([footCreditsInset(182, 54), footCreditsInset(54, 54), footCreditsInset(40, 54), FOOT_CELL]).toEqual([136, 8, 8, 44]);
  });
});

describe("T1189 the map's bottom inset stands its scale bar above the floating line", () => {
  it("desktop (no foot bar, inset 0): at least the line's own height, so the scale bar clears the picker; a phone keeps the foot's inset", () => {
    expect([mapBottomInset(true, 0, 54), mapBottomInset(true, 0, 0), mapBottomInset(true, 40, 54)]).toEqual([54, 0, 54]);
    expect([mapBottomInset(false, 182, 54), mapBottomInset(false, 0, 54), mapBottomInset(false, 54, 0)]).toEqual([182, 0, 54]);
  });
});

describe("T1212 the © rule and the key agree; the key chip is on the 14 px edge", () => {
  const col = (over: Record<string, unknown>) => ({
    flowParam: "discharge", horizon: 0, mm: { onConditions: false }, cond: { marks: [] }, gearMarked: true, regsLayer: "standard",
    salmonOffered: true, statusOk: true, salmonFacts: null, setRegsLayer: () => {}, isolated: null, isolate: () => {},
    layers: { water: { drawn: "regulations" }, effective: { groups: { obstacles: false } } }, ...over,
  }) as never;
  it("the floating line is drawn exactly while the regulations are drawn and the index is in (the © then is its last cell, phone width)", () => {
    for (const [statusOk, drawn, line] of [[true, "regulations", true], [false, "regulations", false], [true, "lakes", false]] as const) {
      render(at(412, <MapLegend col={col({ statusOk, layers: { water: { drawn }, effective: { groups: { obstacles: false } } } })}
                                conditions={false} palette={LIGHT} theme="light" mapDay={null} />));
      expect([statusOk, drawn, screen.queryByTestId("map-key-chip") !== null]).toEqual([statusOk, drawn, line]);
      if (line) {
        const el = screen.getByTestId("foot-line") as HTMLElement;
        // 14 px in at the left; at the right the room the map's © takes (its 14 px edge and 44 px press)
        expect([el.style.paddingLeft, el.style.paddingRight]).toEqual(["14px", "58px"]);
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
    expect(step?.body).toBe("Tap the day to choose another; the map's colours and every page follow it.");
  });
});

