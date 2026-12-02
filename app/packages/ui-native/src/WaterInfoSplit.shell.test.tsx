/**
 * (T1366, owner 2026-12-02: "look at map card, it has the same look I want") THE INFO VIEW'S WIDE SPLIT IS THE MAP TAB'S, by the
 * same pieces: from the tablet breakpoint (900) a lake with a pinned map is `WaterSplit`: the facts column (`SPLIT_TEXT_WIDTH`) on the
 * left and the bordered map pane on the right, both in the frame's column; at 899 it is the phone's layout, unchanged (the map above
 * the scroll). jsdom has no layout, so what is pinned is the tree: the same two test ids as the Map tab's split, the facts before the
 * map (tab order: tabs, facts, map), the facts scroll in their own column and the map stays in its pane. A water with no map has no
 * split at any width. The map renderer is a stub.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { Text, View } from "react-native";
import { decodeLakeFacts, type LakeFacts } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { LayoutWidthContext } from "@app/ui";
import { LIGHT } from "./theme";

type Stub = { creditsChip?: boolean; waterLine?: { sections: readonly number[] }; modes?: Record<string, string>; groups?: Record<string, boolean>; lakes?: unknown; bare?: boolean;
              info?: { access: readonly { kind: string }[] | null } | null; onError?: (e: Error) => void; lockTo?: unknown };
vi.mock("./MiniMap", () => ({
  MiniMap: (p: Stub) => (
    <View><Text testID="mini-map">{JSON.stringify({ modes: p.modes, depth: p.groups?.depth, water: p.waterLine?.sections, lakes: !!p.lakes, bare: p.bare, chip: p.creditsChip })}</Text>
      {p.info?.access && <Text testID="mini-map-access">{p.info.access.map((a) => a.kind).join(",")}</Text>}
      <Text testID="mini-map-lock">{JSON.stringify(p.lockTo ?? null)}</Text>
      <Text testID="mini-map-fail" onPress={() => p.onError?.(new Error("tiles: refused"))}>fail</Text></View>
  ),
}));
// (T1332) the water's facts handed over (the release read is the hook's own test's); null: a release with none
const held = vi.hoisted(() => ({ facts: null as unknown, read: null as unknown, reported: [] as string[] }));
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()),
  useItemFacts: () => held.read ?? ({ state: "ready", value: held.facts, error: null }),
  mapError: (e: Error) => { held.reported.push(e.message); } }));
const { WaterInfo } = await import("./WaterViews");
afterEach(() => { cleanup(); held.facts = null; held.read = null; held.reported.length = 0; });

const H = "d768d6e135e62b99";
const HANDLES = [0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99];
/** section 12: digitised, deepest line 6096 cm, survey 1971, numbered in feet; section 13: a chart exists, no lines (sheet) */
const FACTS: LakeFacts = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...HANDLES, 0, 2, 12, 2, 0, 0xd0, 0x2f, 0xb3, 0x0f, 2, 1, 1, 0, 0, 0, 0]), H);
const LAKE = "gnis:lake" as ItemId;
const BOX = [-122.5, 49.3, -122.3, 49.4] as const;
const source = (kind: string, sections: number[], areaHa: number | null = 1234) => ({
  ...makeFixtureSource(),
  water: async () => ({ item: LAKE, name: "Test Lake", kind, sections: sections as unknown as SectionId[], areaHa }),
  waterBox: async () => BOX,
});
const runs = { facts: null, problem: "failed", loading: false, chosen: [], pentad: 58 } as never;
let width = 390;
const size = (w: number) => {
  width = w;
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: w });
  window.dispatchEvent(new Event("resize"));
};
afterEach(() => { cleanup(); size(390); });
const open = (w: number, src = source("lake", [12])) => {
  size(w);
  return render(<LayoutWidthContext.Provider value={width}>
    <WaterInfo source={src as never} item={LAKE} tapSid={12 as SectionId} palette={LIGHT} runs={runs} offered
               lakes={{ file: "ready", facts: FACTS }} tiles={{} as never} lakeFeed={{ facts: FACTS } as never} onView={() => undefined} />
  </LayoutWidthContext.Provider>);
};

describe("(T1366) the Info view splits like the Map tab", () => {
  it("899 px is the phone's layout (map above the scroll); 900 px is the split", async () => {
    open(899);
    await screen.findByTestId("info-depth-map");
    expect(screen.queryByTestId("water-info-split")).toBeNull();
    expect(screen.queryByTestId("water-map-text")).toBeNull();
    expect(screen.queryByTestId("water-map-pane")).toBeNull();
    cleanup();
    open(900);
    await screen.findByTestId("info-depth-map");
    expect(screen.getByTestId("water-info-split")).not.toBeNull();
    expect(screen.getByTestId("water-map-text")).not.toBeNull();
    expect(screen.getByTestId("water-map-pane")).not.toBeNull();
  });

  it("the facts are in the text column and before the map; the map is in the pane", async () => {
    for (const w of [900, 1280, 1920]) {
      open(w);
      await screen.findByTestId("info-depth-map");
      const text = screen.getByTestId("water-map-text"), pane = screen.getByTestId("water-map-pane");
      expect(text.compareDocumentPosition(pane) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(within(text).getByTestId("water-info")).not.toBeNull();
      expect(within(text).getByTestId("info-tiles")).not.toBeNull();
      expect(within(pane).getByTestId("info-depth-map")).not.toBeNull();
      expect(within(text).queryByTestId("info-depth-map")).toBeNull();
      cleanup();
    }
  });

  it("a water with no pinned map is one column at any width", async () => {
    open(1280, source("stream", [12]));
    await screen.findByTestId("water-info");
    expect(screen.queryByTestId("water-info-split")).toBeNull();
    expect(screen.queryByTestId("info-depth-map")).toBeNull();
  });
});
