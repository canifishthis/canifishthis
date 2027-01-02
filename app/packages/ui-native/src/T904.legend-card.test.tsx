/**
 * T904 (owner 2026-11-19: "map in background and remove big white bars on desktop"): at the desktop class (window ≥ 1280 px) the map keeps its whole
 * height and its keys float over it; at 1279 px and below (tablet, phone) they are the bar under it. The Conditions map's card (T2198) has its own
 * test, ConditionsFoot.test.tsx.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, render, screen } from "@testing-library/react";
import { LayoutWidthContext } from "@app/ui";
import { creditsRowHeight } from "@app/map";
import { FOOT_ROW_GAP } from "./shell/mapRoom";
import { MapLegend, mapFootInset } from "./shell/MapLegend";
import { tabsAsRail } from "@app/ui";
import { LIGHT } from "./theme";

afterEach(cleanup);

const col = {
  flowParam: "discharge", horizon: 0, mm: { onConditions: true }, cond: { marks: [] }, gearMarked: false, regsLayer: "standard",
  salmonOffered: false, statusOk: true, salmonFacts: null, isolated: null, isolate: () => {}, forecastRow: { state: "none", line: "in no watershed" }, pickDay: () => {},
  layers: { water: { drawn: "regulations" }, effective: { groups: { obstacles: false }, layers: { gauges: false } } },
} as never;
describe("(T904) the map's keys at the desktop breakpoint", () => {
  it("the scale bar, attribution and gauge chip drop to the map's bottom at 1280 px; on all three map tabs; lifted over the bar at 1279", () => {
    const inset = (w: number, tab: string) => mapFootInset(tabsAsRail(w >= 1280 ? "desktop" : "tablet"), tab, 140);
    expect(inset(1280, "conditions")).toBe(0);
    expect(inset(1279, "conditions")).toBe(140);
    expect(inset(1280, "map")).toBe(0);
    expect(inset(1280, "runs")).toBe(0);
    expect(inset(1279, "map")).toBe(140);
    expect(inset(1279, "runs")).toBe(140);
    expect(inset(1280, "spots")).toBe(140);
  });

  // T1189 (owner 2026-11-28): the Rules key is behind the same button at every width; on a desktop the © keeps the map's corner, under the card
  it("Map tab: the key is the card's corner button at 1280 and at 1279, and the card leaves the credits their room under it at 1280", () => {
    const map = { ...(col as object), mm: { onConditions: false }, layers: { water: { drawn: "regulations" }, effective: { groups: { obstacles: false } } } } as never;
    const key = (w: number) => render(<LayoutWidthContext.Provider value={w}><MapLegend col={map} conditions={false} palette={LIGHT} theme="light" mapDay={null} /></LayoutWidthContext.Provider>);
    const room = () => screen.getByTestId("rules-map-card").parentElement!.parentElement!.style.paddingBottom;
    key(1280);
    expect([screen.queryByTestId("legend-card"), screen.queryByTestId("legend-strip")]).toEqual([null, null]);
    expect([screen.getByTestId("map-key-chip") !== null, room()]).toEqual([true, `${creditsRowHeight() + FOOT_ROW_GAP}px`]);
    cleanup();
    key(1279);
    expect([screen.queryByTestId("legend-card"), screen.queryByTestId("legend-strip")]).toEqual([null, null]);
    expect([screen.getByTestId("map-key-chip") !== null, room()]).toEqual([true, `${FOOT_ROW_GAP + 2}px`]);
  });
});
