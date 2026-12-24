/**
 * (T1707, r11-look-1) THE FACTS TAB IN A SHORT WINDOW (the website on a phone held sideways, a laptop at 200 % zoom): the map took the whole
 * page and the facts under it were 0 px tall. There the map is the first thing IN the facts' scroll, at its least height; in a taller window it
 * stays over the scroll, as before. The map renderer is replaced by a line (no WebGL in jsdom).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Text, View } from "react-native";
import { decodeLakeFacts, FACTS_MAP_HEIGHT, FACTS_SHORT_WINDOW, type LakeFacts } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { LayoutWidthContext } from "@app/ui";
import { LIGHT } from "./theme";

const win = vi.hoisted(() => ({ width: 844, height: 390, scale: 1, fontScale: 1 }));
vi.mock("react-native", async (orig) => ({ ...(await orig<typeof import("react-native")>()), useWindowDimensions: () => win }));
vi.mock("./MiniMap", () => ({ MiniMap: ({ height }: { height: number }) => <View><Text testID="mini-map">{height}</Text></View> }));
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()), useItemFacts: () => ({ state: "ready", value: null, error: null }) }));
const { WaterInfo } = await import("./WaterViews");
afterEach(cleanup);

const H = "d768d6e135e62b99";
const HANDLES = [0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99];
const FACTS: LakeFacts = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...HANDLES, 0, 2, 12, 2, 0, 0xd0, 0x2f, 0xb3, 0x0f, 2, 1, 1, 0, 0, 0, 0]), H);
const LAKE = "gnis:lake" as ItemId;
const src = { ...makeFixtureSource(), water: async () => ({ item: LAKE, name: "Test Lake", kind: "lake", sections: [12] as unknown as SectionId[], areaHa: 1234 }),
              waterBox: async () => [-122.5, 49.3, -122.3, 49.4] as const };
const runs = { facts: null, problem: "failed", loading: false, chosen: [], pentad: 58 } as never;
const at = async (height: number) => {
  win.height = height;
  render(<LayoutWidthContext.Provider value={844}>
    <WaterInfo source={src as never} item={LAKE} tapSid={12 as SectionId} palette={LIGHT} runs={runs} offered lakes={{ file: "ready", facts: FACTS }}
               tiles={{} as never} lakeFeed={{ facts: FACTS } as never} onView={() => undefined} />
  </LayoutWidthContext.Provider>);
  const map = await screen.findByTestId("mini-map");
  return { inScroll: screen.getByTestId("water-info").contains(map), height: Number(map.textContent) };
};

describe("(T1707) the Facts tab's map in a short window", () => {
  it("scrolls away with the facts, at its least height", async () => {
    expect(await at(390)).toEqual({ inScroll: true, height: FACTS_MAP_HEIGHT.min });
    cleanup();
    expect((await at(FACTS_SHORT_WINDOW - 1)).inScroll).toBe(true);
  });
  it("stays over the scroll, as tall as the lake asks, from there up", async () => {
    const got = await at(FACTS_SHORT_WINDOW);
    expect(got.inScroll).toBe(false);
    expect(got.height).toBe(FACTS_MAP_HEIGHT.max);
  });
});
