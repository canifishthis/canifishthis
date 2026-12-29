/**
 * (T1362, owner 2026-12-04 "A: all four ideas") A LAKE'S FACTS MAP, ON A PHONE: the name is a framed chip on the map (the page's
 * heading) and the title row above the map is gone; an expand button (44 px, "Open the big map") opens this water's Map tab; the
 * map's height is the lake's shape (core `factsMapFrame`, 160-320) and its camera the frame's; the map is handed the lake as the
 * lit water (`highlight`, the ring) and the other waters grey (T1570: `focus`, as the Map tab), and the © is lifted above the button. The wide split keeps its two columns and
 * its title row, with the grey others and the framing on the right-hand map. A stream keeps its map card. The map renderer is a stub
 * (the focus paint on both engines is `packages/map` `focus` tests; the props reach them in `web/WebMap.tsx` / `native/PhoneMap.tsx` of `@app/map`).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { Text, View } from "react-native";
import { decodeLakeFacts, factsMapFrame, type LakeFacts } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { LayoutWidthContext } from "@app/ui";
import { LIGHT, MAP_EDGE } from "./theme";
import { WaterViewsContext } from "./ViewSwipe";

type Stub = { camera?: unknown; height?: number; highlight?: readonly number[]; focus?: boolean; selection?: string };
vi.mock("./MiniMap", () => ({
  MiniMap: (p: Stub) => (
    <View><Text testID="mini-map-props">{JSON.stringify({ camera: p.camera, height: p.height, highlight: p.highlight, focus: p.focus, selection: p.selection })}</Text></View>
  ),
}));
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()),
  useItemFacts: () => ({ state: "ready", value: null, error: null }) }));
const { WaterInfo } = await import("./WaterViews");

const H = "d768d6e135e62b99";
const HANDLES = [0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99];
const FACTS: LakeFacts = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...HANDLES, 0, 2, 12, 2, 0, 0xd0, 0x2f, 0xb3, 0x0f, 2, 1, 1, 0, 0, 0, 0]), H);
const LAKE = "gnis:lake" as ItemId;
const TALL = [-122.4, 49.3, -122.38, 49.34] as const;   // taller than it is wide
const LONG = [-122.5, 49.3, -122.3, 49.31] as const;     // much wider than it is tall
const source = (kind: string, box: readonly number[]) => ({
  ...makeFixtureSource(),
  water: async () => ({ item: LAKE, name: "Wahleach Lake", kind, sections: [12] as unknown as SectionId[], areaHa: 1234 }),
  waterBox: async () => box,
});
const runs = { facts: null, problem: "failed", loading: false, chosen: [], pentad: 58 } as never;
const onView = vi.fn();
const views = { views: ["regs", "conditions", "info", "map"], on: "info", onView, onBack: () => {}, backLabel: "Back", close: () => {}, closeLabel: "Close",
                swipe: null, bodySwipe: null } as never;
const open = (w: number, box: readonly number[] = TALL, kind = "lake") => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: w });
  Object.defineProperty(window, "innerWidth", { configurable: true, value: w });
  window.dispatchEvent(new Event("resize"));
  return render(<LayoutWidthContext.Provider value={w}><WaterViewsContext.Provider value={views}>
    <WaterInfo source={source(kind, box) as never} item={LAKE} tapSid={12 as SectionId} palette={LIGHT} runs={runs} offered
               lakes={{ file: "ready", facts: FACTS }} tiles={{} as never} lakeFeed={{ facts: FACTS } as never} onView={() => undefined} />
  </WaterViewsContext.Provider></LayoutWidthContext.Provider>);
};
const handed = async () => JSON.parse((await screen.findByTestId("mini-map-props")).textContent!) as Stub;
afterEach(() => { cleanup(); onView.mockClear(); });

describe("(T1362) the Facts map on a phone", () => {
  it("(T2144) the name is in the back row and the page's one heading; the map says it no more", async () => {
    open(390);
    const title = await screen.findByTestId("water-title");
    expect([within(title).getByRole("heading").textContent, title.parentElement!.contains(screen.getByTestId("water-back"))]).toEqual(["Wahleach Lake", true]);
    expect(screen.queryByTestId("info-depth-map-name")).toBeNull();
    expect(screen.getAllByRole("heading").filter((h) => h.textContent === "Wahleach Lake")).toHaveLength(1);
  });

  it("(T1507, owner: the expand button can be dropped) the Facts map has no expand button", async () => {
    open(390);
    await screen.findByTestId("info-depth-map");
    expect(screen.queryByTestId("info-depth-map-open")).toBeNull();
  });

  it("the map is handed the lake lit and the others grey, the frame's height and camera, and the © lifted over the button", async () => {
    open(390);
    const p = await handed();
    const frame = factsMapFrame(TALL, { width: 390, edge: MAP_EDGE, maxZoom: 15 });
    expect(p).toEqual({ camera: frame.camera, height: frame.height, highlight: [12], focus: true, selection: "dim" });
  });

  it("a tall lake gets a tall map, a long one the least, 160", async () => {
    open(390, TALL);
    const tall = (await handed()).height!;
    cleanup();
    open(390, LONG);
    const long = (await handed()).height!;
    expect([tall, long]).toEqual([320, 160]);
  });

  it("a stream has no lake map: its title row stays and its stream map card is as it was", async () => {
    open(390, TALL, "stream");
    await screen.findByTestId("water-info");
    expect(screen.queryByTestId("info-depth-map")).toBeNull();
    expect(screen.getByTestId("water-title")).not.toBeNull();
  });
});

const tall = (h: number) => Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: h });
describe("(T1817) a low window", () => {
  afterEach(() => tall(844));
  it("a phone held sideways: the facts at the left, the map beside them, the name in the back row above both (T2144); under 640 px one column", async () => {
    tall(390);
    const seen = async () => {
      await handed();
      const two = screen.queryByTestId("water-info-sideways"), facts = screen.getByTestId("water-info"), map = screen.getByTestId("info-depth-map");
      return { two: !!two, factsFirst: !!(facts.compareDocumentPosition(map) & Node.DOCUMENT_POSITION_FOLLOWING), inside: facts.contains(map),
               chip: !!screen.queryByTestId("info-depth-map-name"), title: screen.getByTestId("water-title").textContent };
    };
    const both = { two: true, factsFirst: true, inside: false, chip: false, title: "Wahleach Lake" };
    open(640);
    expect(await seen()).toEqual(both);
    cleanup();
    open(844);
    expect(await seen()).toEqual(both);
    cleanup();
    open(639);
    expect(await seen()).toMatchObject({ two: false, inside: true });
  });

  // MUTATION: keep the map above the scroller -> 0 px of facts on an 844 x 390 screen
  it("the map is the least height and stands in the page that scrolls; upright it stays above it", async () => {
    const seen = async () => [(await handed()).height, screen.getByTestId("water-info").contains(screen.getByTestId("mini-map-props"))];
    tall(390);
    open(600);
    const narrow = await seen();
    cleanup();
    tall(844);
    open(390);
    expect([narrow, await seen()]).toEqual([[160, true], [320, false]]);
  });
});

describe("(T1362) the wide split", () => {
  it("keeps its two columns and its title row, no chip or expand button; the right-hand map is grey and lit", async () => {
    open(1280);
    await screen.findByTestId("water-info-split");
    expect(screen.getByTestId("water-title")).not.toBeNull();
    expect(screen.queryByTestId("info-depth-map-name")).toBeNull();
    expect(screen.queryByTestId("info-depth-map-open")).toBeNull();
    const p = await handed();
    expect([p.focus, p.highlight]).toEqual([true, [12]]);
    expect(p.camera).toMatchObject({ zoom: expect.any(Number) });
  });
});
