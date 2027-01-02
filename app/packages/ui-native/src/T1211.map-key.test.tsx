/**
 * T1211 — THE MAP KEY FLOATS OVER THE MAP (owner 2026-11-26: "Floating \"Map key\" over the map, near the bottom"). On a
 * phone the Map tab's regulations key is a chip, not a bar: named aloud, a thumb's target, the whole key behind one press;
 * and the two rule statuses are "Its own rules / Region rules only" everywhere they are named.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, useState } from "react";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { closedKey, MAP_KEY, salmonLegend, WATER_STATUS } from "@app/core";
import { salmonStatusColour } from "@app/map/colours";
import { waterMapStatus } from "./shell/WaterModeHost";
import { BackLayerContext, LayoutWidthContext, type BackLayers } from "@app/ui";
import { MapLegend } from "./shell/MapLegend";
import { moreBelow } from "./shell/FadedScroll";
import { noteMapTap } from "./shell/MapKey";
import { LIGHT } from "./theme";

afterEach(cleanup);
/** the window's width (react-native-web reads it on a resize): the Key word shows from 360 px up */
const windowWidth = (w: number) => { Object.defineProperty(document.documentElement, "clientWidth", { value: w, configurable: true }); Object.defineProperty(window, "innerWidth", { value: w, configurable: true }); act(() => { window.dispatchEvent(new Event("resize")); }); };

const col = (regsLayer: "standard" | "salmon", over: Record<string, unknown> = {}, obstacles = false) => ({
  flowParam: "discharge", horizon: 0, mm: { onConditions: false }, cond: { marks: [] }, gearMarked: true, regsLayer,
  salmonOffered: true, statusOk: true, salmonFacts: null, setRegsLayer: () => {}, isolated: null, isolate: () => {},
  layers: { water: { drawn: "regulations" }, effective: { groups: { obstacles } } }, ...over,
}) as never;
const show = (mode: "standard" | "salmon" = "standard", obstacles = false) =>
  render(<MapLegend col={col(mode, {}, obstacles)} conditions={false} palette={LIGHT} theme="light" mapDay={null} />);
/** the key over a map whose isolate is real state (useMapColouring's toggle: the same class again shows all) */
function Isolating({ mode = "standard", day = null }: { mode?: "standard" | "salmon"; day?: Date | null }) {
  const [isolated, setIsolated] = useState<string | null>(null);
  const isolate = (c: string) => setIsolated((p) => (p === c ? null : c));
  return <MapLegend col={col(mode, { isolated, isolate })} conditions={false} palette={LIGHT} theme="light" mapDay={day} />;
}
const chipWord = () => screen.getByTestId("map-key-word").textContent;
const words = () => screen.queryAllByTestId("legend-entry").map((e) => e.textContent);
const LAND = ["Park", "Indigenous land", "No entry or no fishing", "Permission needed"];

describe("(T1211) the floating Map key", () => {
  it("(T2008) a line for the lakes with red stripes, where the release says which they are; never on the Salmon map", () => {
    windowWidth(390);
    const line = (mode: "standard" | "salmon", age: object | undefined) => {
      cleanup();
      render(<MapLegend col={col(mode, { mapStatus: { index: { age } } })} conditions={false} palette={LIGHT} theme="light" mapDay={null} />);
      fireEvent.click(screen.getByTestId("map-key-chip"));
      return words().find((w) => w!.includes("16")) ?? null;
    };
    expect([line("standard", {}), line("standard", undefined), line("salmon", {})]).toEqual(["Closed to most anglers 16 and over", null, null]);
  });
  it("closed: the card's corner button named \"Key\", a 44 px target, the map's colours beside it and no entries", () => {
    windowWidth(390);
    show();
    const chip = screen.getByTestId("map-key-chip");
    expect([chip.getAttribute("role"), chip.getAttribute("aria-label"), chip.getAttribute("aria-expanded"), chip.textContent]).toEqual(["button", "Key", "false", "Key"]);
    expect([parseFloat(chip.style.height) >= 44, parseFloat(chip.style.width) >= 44]).toEqual([true, true]);
    expect([screen.getByTestId("map-key-row").textContent, screen.getByTestId("map-key-bars").children.length]).toEqual(["ClosedIts own rulesRegion rules onlyKey", 3]);
    expect([screen.queryByTestId("map-popup"), words()]).toEqual([null, []]);
  });

  it("a press opens the whole key over its button: the waters, the gear and the region's border, the land; a second press closes it", () => {
    show();
    fireEvent.click(screen.getByTestId("map-key-chip"));
    // (T1408) open is aria-expanded alone: the label stays "Key"
    expect([screen.getByTestId("map-key-chip").getAttribute("aria-expanded"), screen.getByTestId("map-key-chip").getAttribute("aria-label")]).toEqual(["true", "Key"]);
    expect(words()).toEqual(["Closed", "Its own rules", "Region rules only", "No public access", "Not fishable", "Fly fishing only", "Bait ban", "Region boundary", ...LAND]);
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(words()).toEqual([]);
    fireEvent.click(screen.getByTestId("map-key-chip"));
    fireEvent.click(screen.getByTestId("map-popup-close"));
    expect(words()).toEqual([]);
  });

  it("a class shown alone is said on the chip, open or closed; one tap on Show all draws every class again", () => {
    render(<Isolating />);
    expect(screen.queryByTestId("map-key-show-all")).toBeNull();
    fireEvent.click(screen.getByTestId("map-key-chip"));
    fireEvent.click(screen.getAllByTestId("legend-entry").find((e) => e.textContent === "Its own rules")!);
    fireEvent.click(screen.getByTestId("map-key-chip"));                    // the key closed: the isolate stays
    expect(words()).toEqual([]);
    expect(chipWord()).toBe("Showing: Its own rules");
    expect(screen.getByTestId("map-key-chip").getAttribute("aria-label")).toBe("Map key. Showing Its own rules alone on the map");
    const all = screen.getByTestId("map-key-show-all");
    expect([all.getAttribute("role"), parseFloat(all.style.minHeight)]).toEqual(["button", 44]);
    fireEvent.click(all);
    expect(screen.queryByTestId("map-key-word")).toBeNull();   // every class again
    expect(screen.queryByTestId("map-key-show-all")).toBeNull();
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(screen.getAllByTestId("legend-entry").filter((e) => e.getAttribute("aria-pressed") === "true")).toEqual([]);
  });

  // (review) "<class> only" misstated the rules ("Region rules only only"; "Closed Oct 10 only": closed ONLY that day)
  const DAY = new Date(2026, 9, 10, 12);
  for (const [mode, day, label] of [
    ["standard", null, "Closed"], ["standard", null, "Its own rules"], ["standard", null, "Region rules only"],
    ["standard", null, "No public access"], ["standard", DAY, closedKey(DAY)],
    ["salmon", null, MAP_KEY.salmon.open], ["salmon", null, MAP_KEY.salmon.release], ["salmon", null, MAP_KEY.salmon.closed],
    ["salmon", null, MAP_KEY.salmon.check],
  ] as const) {
    it(`${mode}${day ? ", a picked day" : ""}: "${label}" shown alone reads "Showing: ${label}", seen and heard`, () => {
      render(<Isolating mode={mode} day={day} />);
      fireEvent.click(screen.getByTestId("map-key-chip"));
      fireEvent.click(screen.getAllByTestId("legend-entry").find((e) => e.textContent === label)!);
      fireEvent.click(screen.getByTestId("map-key-chip"));
      expect(chipWord()).toBe(`Showing: ${label}`);
      expect(screen.getByTestId("map-key-chip").getAttribute("aria-label")).toBe(`Map key. Showing ${label} alone on the map`);
      expect(screen.getByTestId("map-key-show-all").getAttribute("aria-label")).toBe(MAP_KEY.chip.showAll);
    });
  }
  it("the dated Closed reads as a day's status, not a rule (\"Showing: Closed Oct 10\")", () => {
    expect(MAP_KEY.chip.showing(closedKey(DAY))).toBe("Showing: Closed Oct 10");
  });

  it("a water's own Map view draws every class: a main-map isolate never greys the water opened (review)", () => {
    const status = { day: "2026-10-10", only: "own" as const };
    expect(waterMapStatus(status)).toEqual({ day: "2026-10-10", only: null });
    expect(waterMapStatus(null)).toBeNull();
    // that it is what the water's view is handed: tools/water-map-status.test.ts (reads the source; no fs here)
  });

  it("fish obstacles on: their marks are in the opened key (the bar had them; T300)", () => {
    show("standard", true);
    expect(screen.queryByTestId("legend-obstacles")).toBeNull();
    fireEvent.click(screen.getByTestId("map-key-chip"));
    const card = screen.getByTestId("map-key-card");
    expect(card.querySelector('[data-testid="legend-obstacles"]')?.textContent).toContain(MAP_KEY.obstacle.falls);
  });

  it("the open key is a back layer (Android's back, the browser's) and a tap on the map closes it", () => {
    const open: (() => void)[] = [];
    const layers: BackLayers = { register: (c) => { open.push(c); return () => { open.splice(open.indexOf(c), 1); }; },
                                 back: () => { const c = open.at(-1); if (!c) return false; c(); return true; } };
    render(<BackLayerContext.Provider value={layers}>
      <MapLegend col={col("standard")} conditions={false} palette={LIGHT} theme="light" mapDay={null} />
    </BackLayerContext.Provider>);
    expect(open).toHaveLength(0);
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(open).toHaveLength(1);
    act(() => { layers.back(); });
    expect([words(), open.length]).toEqual([[], 0]);
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(words().length).toBeGreaterThan(0);
    act(() => { noteMapTap(); });
    expect([words(), open.length]).toEqual([[], 0]);
  });

  it.each([390, 768, 1280])("(T2197) the key starts shut at %i px wide, and the button opens and shuts it", (width) => {
    render(<LayoutWidthContext.Provider value={width}>
      <MapLegend col={col("standard")} conditions={false} palette={LIGHT} theme="light" mapDay={null} />
    </LayoutWidthContext.Provider>);
    const open = () => screen.queryByTestId("map-key-card") !== null, seen = [open()];
    for (let i = 0; i < 2; i++) { fireEvent.click(screen.getByTestId("map-key-chip")); seen.push(open()); }
    expect(seen).toEqual([false, true, false]);
  });

  it("(T1498, owner B) the card's bars wear the colours of the map shown now: Game fish the water statuses, Salmon its own", () => {
    const css = (c: string) => { const d = document.createElement("i"); d.style.backgroundColor = c; return d.style.backgroundColor; };
    const seen = (["standard", "salmon"] as const).map((mode) => { show(mode); const c = [...screen.getByTestId("map-key-bars").children].map((e) => (e as HTMLElement).style.backgroundColor); cleanup(); return c; });
    expect(seen).toEqual([[LIGHT.waterStatus.closed, LIGHT.waterStatus.own, LIGHT.waterStatus.base].map(css), salmonLegend().slice(0, 3).map((r) => css(salmonStatusColour("light", r.status, false)))]);
  });

  it("Salmon's key is the same chip, its own entries behind it", () => {
    show("salmon");
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(words().slice(0, 3)).toEqual([MAP_KEY.salmon.open, MAP_KEY.salmon.release, MAP_KEY.salmon.closed]);
  });

  it("(T2120) the open key does not move: a class shown alone changes nothing beside the chip; its \"Show all\" is the card's own row, off until there is something to undo", () => {
    render(<Isolating />);
    const chip = () => screen.getByTestId("rules-map-card").textContent;
    fireEvent.click(screen.getByTestId("map-key-chip"));
    const card = screen.getByTestId("map-key-card"), before = [chip(), card.querySelectorAll("*").length], popup = screen.getByTestId("map-popup");
    const all = () => screen.getByTestId("map-key-show-all");
    expect([popup.contains(all()), all().textContent, all().getAttribute("aria-disabled")]).toEqual([true, MAP_KEY.chip.showAll, "true"]);
    fireEvent.click(screen.getAllByTestId("legend-entry").find((e) => e.textContent === "Closed")!);
    expect([chip(), card.querySelectorAll("*").length]).toEqual(before);
    expect([screen.queryByTestId("map-key-word"), popup.contains(all()), all().getAttribute("aria-disabled")]).toEqual([null, true, null]);
    fireEvent.click(all());
    expect(screen.getAllByTestId("legend-entry").filter((e) => e.getAttribute("aria-pressed") === "true")).toEqual([]);
    expect(screen.getByTestId("map-key-card")).toBeTruthy();               // and the key stays open
  });
});

describe("(T1211) the two rule statuses' words, everywhere", () => {
  it("the key and the status's own label say \"Its own rules\" and \"Region rules only\" (owner 2026-11-26)", () => {
    expect([MAP_KEY.status.own, MAP_KEY.status.base]).toEqual(["Its own rules", "Region rules only"]);
    expect([WATER_STATUS.own.label, WATER_STATUS.base.label]).toEqual(["Its own rules", "Region rules only"]);
  });

  it("(T2122) zoomed out past the first obstacles the key has one line for them, no marks the map does not draw", () => {
    render(<MapLegend col={col("standard", { obstaclesFar: true }, true)} conditions={false} palette={LIGHT} theme="light" mapDay={null} />);
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect([screen.getByTestId("legend-obstacles").textContent, screen.getAllByTestId(/^obstacle-icon-/).length]).toEqual(["Fish obstacles: zoom in to see them", 1]);
  });
  it("(T2122) the last line fades while more stands below, not at the end and not when all is seen", () => {
    expect([moreBelow(320, 278, 0), moreBelow(320, 278, 42), moreBelow(278, 278, 0), moreBelow(320, 0, 0)]).toEqual([true, false, false, false]);
  });
});
