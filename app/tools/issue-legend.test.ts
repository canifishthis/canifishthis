// @vitest-environment jsdom
/**
 * (T759) THE ISSUE STRIPE'S LEGEND ENTRY: "Check rule", a line wearing the stripe, among the Salmon key's waters, only
 * while the Salmon key is up AND the map has issue waters to mark (so only where the stripe can appear).
 */
import "./render-setup.ts";
import { createElement as h } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MAP_KEY } from "@app/core";
import { issueStripeColours } from "@app/map/colours";
import { MapLegend } from "../packages/ui-native/src/shell/MapLegend";
import { LIGHT } from "../packages/ui-native/src/theme";

afterEach(cleanup);
const col = (regsLayer: "standard" | "salmon", issueFeed: unknown) => ({
  flowParam: "discharge", horizon: 0, mm: { onConditions: false }, cond: { marks: [] }, gearMarked: true, regsLayer, issueFeed,
  salmonOffered: true, statusOk: true, salmonFacts: null, setRegsLayer: () => {},
  layers: { water: { drawn: "regulations" }, effective: { groups: { obstacles: false } } },
}) as never;
// (T1211) the Map tab's key floats behind its chip: drawn, then opened
const draw = (c: never) => { const r = render(h(MapLegend, { col: c, conditions: false, palette: LIGHT, theme: "light", mapDay: null }));
  const chip = screen.queryByTestId("map-key-chip"); if (chip) fireEvent.click(chip); return r; };
const FEED = { sections: new Set([1]) };

describe("(T759) the legend's issue entry", () => {
  it("Salmon key with issue waters: one entry, its line with the stripe on it, the last of the waters", () => {
    draw(col("salmon", FEED));
    const entries = screen.getAllByTestId("legend-entry").map((e) => e.textContent);
    expect(entries).toEqual(["Keep salmon", "Release only", "Closed", "Check DFO", "No public access", "Not fishable", "Check rule", "Fly fishing only", "Bait ban", MAP_KEY.region, ...Object.values(MAP_KEY.land)]);
    const lines = [...screen.getByText("Check rule").parentElement!.querySelectorAll("path")].map((e) => e.getAttribute("stroke"));
    expect(lines).toEqual([LIGHT.sub, issueStripeColours("light").casing]);
  });
  it("absent without issue waters, and absent from the Standard (Trout) key where the stripe is never drawn", () => {
    draw(col("salmon", null));
    expect(screen.queryByText("Check rule")).toBeNull();
    cleanup();
    draw(col("standard", FEED));
    expect(screen.queryByText("Check rule")).toBeNull();
  });
});
