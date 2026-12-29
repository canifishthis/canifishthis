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
import { KEY_TARGET, moreBelow, noteMapTap } from "./shell/MapKey";
import { DARK, LIGHT } from "./theme";
import { keyBarColours } from "./shell/MapKey";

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

describe("(T1211) the floating Map key", () => {
  it("(T2008) a line for the lakes with red stripes, where the release says which they are; never on the Salmon map", () => {
    windowWidth(390);
    const line = (mode: "standard" | "salmon", age: object | undefined) => {
      cleanup();
      render(<MapLegend col={col(mode, { mapStatus: { index: { age } } })} conditions={false} palette={LIGHT} theme="light" mapDay={null} />);
      fireEvent.click(screen.getByTestId("map-key-chip"));
      return screen.queryByTestId("legend-age-closed")?.textContent ?? null;
    };
    expect([line("standard", {}), line("standard", undefined), line("salmon", {})]).toEqual(["Closed to most anglers 16 and over", null, null]);
  });
  it("closed: a chip named \"Key\", a 44 x 44 target, no bar and no entries", () => {
    windowWidth(390);
    show();
    const chip = screen.getByTestId("map-key-chip");
    expect([chip.getAttribute("role"), chip.getAttribute("aria-label"), chip.getAttribute("aria-expanded")])
      .toEqual(["button", "Key", "false"]);
    // (T1498) three bars in the map's colours and the word "Key" beside them (a window of 360 px or more)
    expect([chip.textContent, screen.getByTestId("map-key-bars").children.length]).toEqual(["Key", 3]);
    expect([parseFloat(chip.style.minHeight), parseFloat(chip.style.minWidth)]).toEqual([KEY_TARGET, KEY_TARGET]);
    expect(screen.queryByTestId("legend-fishery-bar")).toBeNull();
    expect(screen.queryByTestId("legend-strip")).toBeNull();
    expect(words()).toEqual([]);
  });

  it("a press opens the whole key in a card (the bar's seven in its three rows, then the region boundary and the land under them); a second press closes it", () => {
    show();
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(screen.getByTestId("map-key-chip").getAttribute("aria-expanded")).toBe("true");
    // (T1408) open is aria-expanded alone (the label stays "Key"), and a 3 px accent frame in the pictures
    expect(screen.getByTestId("map-key-chip").getAttribute("aria-label")).toBe("Key");
    expect(words()).toEqual(["Closed", "Its own rules", "Region rules only", "No public access", "Not fishable", "Fly fishing only", "Bait ban"]);
    expect(screen.getAllByTestId("legend-row")).toHaveLength(3);
    expect(screen.getByTestId("map-key-lines").textContent).toBe("Region boundaryLandParkIndigenous landNo entry or no fishingPermission needed");
    // (T1208) the boundary's swatch is the map's dash-dot: a dash, a gap, a dot, a gap
    const parts = [...screen.getByTestId("swatch-boundary").children].map((e) => [parseFloat((e as HTMLElement).style.width), (e as HTMLElement).style.backgroundColor !== ""]);
    expect(parts.slice(0, 4)).toEqual([[10, true], [4, false], [2, true], [4, false]]);
    fireEvent.click(screen.getByTestId("map-key-chip"));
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
    expect([all.getAttribute("role"), parseFloat(all.style.minHeight)]).toEqual(["button", KEY_TARGET]);
    fireEvent.click(all);
    expect(screen.queryByTestId("map-key-word")).toBeNull();   // every class again: the chip is its bars alone (T1408)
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

  // (T1189 PROPOSAL "desktop keeps today's open key") the default per width: open on a desktop (1280 up), closed on a phone and a tablet
  it.each([[390, false], [768, false], [1279, false], [1280, true], [1440, true]] as const)(
    "the key at %i px wide is %s by default; the chip closes and reopens it", (width, open) => {
      render(<LayoutWidthContext.Provider value={width}>
        <MapLegend col={col("standard")} conditions={false} palette={LIGHT} theme="light" mapDay={null} />
      </LayoutWidthContext.Provider>);
      expect([screen.queryByTestId("map-key-card") !== null, screen.getByTestId("map-key-chip").getAttribute("aria-expanded")])
        .toEqual([open, String(open)]);
      fireEvent.click(screen.getByTestId("map-key-chip"));
      expect(screen.queryByTestId("map-key-card") !== null).toBe(!open);
      fireEvent.click(screen.getByTestId("map-key-chip"));
      expect(screen.queryByTestId("map-key-card") !== null).toBe(open);
    });

  it("a desktop's open key is no overlay: it registers no back layer and a tap on the map leaves it", () => {
    const open: (() => void)[] = [];
    const layers: BackLayers = { register: (c) => { open.push(c); return () => { open.splice(open.indexOf(c), 1); }; },
                                 back: () => { const c = open.at(-1); if (!c) return false; c(); return true; } };
    render(<BackLayerContext.Provider value={layers}><LayoutWidthContext.Provider value={1440}>
      <MapLegend col={col("standard")} conditions={false} palette={LIGHT} theme="light" mapDay={null} />
    </LayoutWidthContext.Provider></BackLayerContext.Provider>);
    expect([words().length > 0, open.length]).toEqual([true, 0]);
    expect(layers.back()).toBe(false);
    act(() => { noteMapTap(); });
    expect(words().length).toBeGreaterThan(0);
  });

  it("(T1498, owner B) the chip is the line's first cell; its three bars wear the colours of the map shown now (Game fish: the water statuses; Salmon: its own), and the word \"Key\" is ink", () => {
    const css = (c: string) => { const d = document.createElement("i"); d.style.backgroundColor = c; return d.style.backgroundColor; };
    const seen: Record<string, string[]> = {};
    windowWidth(390);
    for (const mode of ["standard", "salmon"] as const) {
      show(mode);
      const line = screen.getByTestId("foot-line");
      expect(line.querySelector("[data-testid]:not([data-testid=foot-line])")!.getAttribute("data-testid")).toBe("map-key-chip");
      seen[mode] = [...screen.getByTestId("map-key-bars").children].map((e) => (e as HTMLElement).style.backgroundColor);
      // the word is ink, never the accent (owner: "i dont like purple text")
      expect(css(screen.getByTestId("map-key-name").style.color)).toBe(css(LIGHT.ink));
      cleanup();
    }
    expect(seen.standard).toEqual([LIGHT.waterStatus.own, LIGHT.waterStatus.base, LIGHT.waterStatus.closed].map(css));
    expect(seen.salmon).toEqual(salmonLegend().slice(0, 3).map((r) => css(salmonStatusColour("light", r.status, false))));
    expect(seen.salmon).not.toEqual(seen.standard);
    // the fallback set (no lead given) is unchanged
    expect(keyBarColours(LIGHT)).toEqual([LIGHT.ink, LIGHT.accent, LIGHT.live]);
    expect(keyBarColours(DARK)).toEqual([DARK.ink, DARK.accent, DARK.live]);
    expect(new Set(keyBarColours(LIGHT)).size + new Set(keyBarColours(DARK)).size).toBe(6);
  });

  it("(T1498, owner: \"when screen is small remove the words key\") under 360 px the bars stand alone; at 360 the word shows", () => {
    windowWidth(359);
    show();
    expect([screen.queryByTestId("map-key-name"), screen.getByTestId("map-key-chip").textContent, screen.getByTestId("map-key-bars").children.length]).toEqual([null, "", 3]);
    cleanup();
    windowWidth(360);
    show();
    expect([screen.getByTestId("map-key-name").textContent, screen.getByTestId("map-key-chip").getAttribute("aria-label")]).toEqual(["Key", "Key"]);
  });

  it("Salmon's key is the same chip, its own entries behind it", () => {
    show("salmon");
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(words().slice(0, 3)).toEqual([MAP_KEY.salmon.open, MAP_KEY.salmon.release, MAP_KEY.salmon.closed]);
  });

  it("(T2120) the open key does not move: a class shown alone changes nothing beside the chip; its \"Show all\" is the card's own row, off until there is something to undo", () => {
    render(<Isolating />);
    const chip = () => screen.getByTestId("foot-line").textContent;
    fireEvent.click(screen.getByTestId("map-key-chip"));
    const card = screen.getByTestId("map-key-card"), before = [chip(), card.querySelectorAll("*").length];
    const all = () => screen.getByTestId("map-key-show-all");
    expect([card.contains(all()), all().textContent, all().getAttribute("aria-disabled")]).toEqual([true, MAP_KEY.chip.showAll, "true"]);
    fireEvent.click(screen.getAllByTestId("legend-entry").find((e) => e.textContent === "Closed")!);
    expect([chip(), card.querySelectorAll("*").length]).toEqual(before);
    expect([screen.queryByTestId("map-key-word"), card.contains(all()), all().getAttribute("aria-disabled")]).toEqual([null, true, null]);
    fireEvent.click(all());
    expect(screen.getAllByTestId("legend-entry").filter((e) => e.getAttribute("aria-pressed") === "true")).toEqual([]);
    expect(screen.getByTestId("map-key-card")).toBeTruthy();               // and the key stays open
  });

  it("a class shown alone: its words are one line and grow with the text only to the cap (type.ts LABEL_PROPS)", () => {
    render(<Isolating />);
    fireEvent.click(screen.getByTestId("map-key-chip"));
    fireEvent.click(screen.getAllByTestId("legend-entry").find((e) => e.textContent === "Its own rules")!);
    fireEvent.click(screen.getByTestId("map-key-chip"));                  // shut: the bar says it (T2120)
    const word = [...screen.getByTestId("map-key-chip").querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent ?? "").startsWith("Showing")) as HTMLElement;
    expect(getComputedStyle(word).whiteSpace).toBe("nowrap");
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
