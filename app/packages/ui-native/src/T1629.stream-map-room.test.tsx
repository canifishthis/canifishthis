/**
 * (T1629, device run 7, Fraser River) A STREAM'S FACTS PAGE DRAWS NOTHING UNDER ITS MAP'S PLACE UNTIL IT IS KNOWN WHETHER IT GETS A PINNED MAP: the tiles
 * were drawn while the stream's card was being read (+34 ms), then the pinned map came in at the top and pushed them down (+94 to +116 ms). A read that
 * ends with no map, or fails, shows the page without one: never a spinner that stays.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Text, View } from "react-native";
import { streamMapView } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { LayoutWidthContext } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./MiniMap", () => ({ MiniMap: () => <View><Text testID="mini-map">map</Text></View> }));
type Read = { state: "loading" | "ready" | "failed"; value: unknown; error: Error | null };
const held = vi.hoisted(() => ({ stream: null as unknown, facts: null as unknown }));
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()),
  useItemFacts: () => ({ state: "ready", value: held.facts, error: null }),
  useWaterStreamMap: () => held.stream as Read }));
const { WaterInfo } = await import("./WaterViews");
afterEach(() => { cleanup(); held.stream = null; held.facts = null; });

const RIVER = "gnis:river" as ItemId;
const src = { ...makeFixtureSource(), water: async () => ({ item: RIVER, name: "Test River", kind: "stream", sections: [12] as unknown as SectionId[], areaHa: null }) };
const runs = { facts: null, problem: "failed", loading: false, chosen: [], pentad: 58 } as never;
const mount = () =>
  render(<LayoutWidthContext.Provider value={390}>
    <WaterInfo source={src as never} item={RIVER} tapSid={12 as SectionId} palette={LIGHT} runs={runs} offered onView={() => undefined} />
  </LayoutWidthContext.Provider>);
const loading: Read = { state: "loading", value: null, error: null };

describe("(T1629, device run 7) a stream's page waits for its map's answer", () => {
  it("while the stream's card is read nothing is drawn under the map's place; the answer 'no map' then shows the page without one", async () => {
    held.stream = loading;
    const view = mount();
    await new Promise((r) => setTimeout(r, 30));   // the water's sheet is in
    expect(screen.queryByTestId("facts-flat-runs")).toBeNull();
    held.stream = { state: "ready", value: null, error: null };
    view.rerender(<LayoutWidthContext.Provider value={390}>
      <WaterInfo source={src as never} item={RIVER} tapSid={12 as SectionId} palette={LIGHT} runs={runs} offered onView={() => undefined} />
    </LayoutWidthContext.Provider>);
    expect(await screen.findByTestId("facts-flat-runs")).toBeTruthy();
  });
  it("a failed read shows the page and says so, never a spinner that stays", async () => {
    held.stream = { state: "failed", value: null, error: new Error("lines: refused") };
    mount();
    expect(await screen.findByTestId("facts-flat-runs")).toBeTruthy();
    expect(screen.queryByTestId("stream-map-failed")).toBeTruthy();
  });
});

// MUTATION: the tile always drawn -> "Salmon go up" stands under the card that says it
it("(T2123, owner 2026-12-28) how far fish swim up is said once: by the river's own card, or among the figures where there is none", async () => {
  const facts = { species: [], falls: [], dams: [], rapids: [], stream: null, stream_lakes: [], lake: null, access: null, access_osm: null, falls_osm: [], fishways: [],
    access_points: [], park_near: null,
    reach: { salmon: "whole", salmon_km: null, salmon_dam_below: false, steelhead: "whole", steelhead_km: null, steelhead_dam_below: false } };
  held.facts = facts;
  held.stream = { state: "failed", value: null, error: new Error("lines: refused") };
  mount();
  expect((await screen.findByTestId("info-tile-seaRun")).textContent).toContain("Whole stream");
  cleanup();
  const view = streamMapView(facts as never, { stem: null, lakeName: () => null, units: "metric" });
  held.stream = { state: "ready", value: { view, stem: null, box: null, key: "x" }, error: null };
  mount();
  expect((await screen.findByTestId("facts-river-reach")).textContent).toContain("Salmon and steelhead: the whole stream");
  expect(screen.queryByTestId("info-tile-seaRun")).toBeNull();
});
