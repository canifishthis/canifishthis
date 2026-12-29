/**
 * (T2100, owner 2026-12-28) A WATER FOUND IN SEARCH, through the real Shell on the regs fixture (the map a stub): the first tap frames it, a
 * second tap on the row, or its button "Open", opens it ("B: Tap twice"); a water of one part on the tab it was searched from, one of several
 * on its Map with the list of parts, whose big button leads to that tab ("A: Conditions"). And the row's own drawing: a word by each dot
 * ("A: Word per row"), the line for the places ("A: Best match"), all of it within the arrow keys' reach.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SEARCH_BAR } from "@app/core";
import type { ItemId, WaterSource } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { HOME, NO_PICK, searchStep, type BrowseTab } from "@app/ui";
import { LIGHT } from "./theme";
import { SearchSheet, SECOND_TAP_MS } from "./SearchSheet";
import { Hit } from "./search/Hit";
import { keyStops, leavesSearch } from "./search/keys";
import type { Row } from "./search/rows";

vi.mock("./MapScreen", () => ({ MapScreen: () => <View><Text>map</Text></View> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
const { Shell } = await import("./Shell");
const { openRegsFixtureWithLines } = await import("@app/data/release/node");

afterEach(cleanup);
beforeAll(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
});
/** The fixture's waters, and the Vedder: cut in two in the release, one part on the screen while the salmon reads both alike (T1651). */
const oneChain = () => Object.assign(openRegsFixtureWithLines(), { regionsOf: async () => ["2"], shippedSalmon: async () => ({ chainOf: () => 0, loaded: ["2"],
  payload: { shards: ["2"], verdicts: [], gears: [], chains: [{ sp: [], g: [], m: 0 }] } }) as never });
const fixture = makeFixtureSource();
const SOURCE: WaterSource = { ...fixture, searchIndex: async () => {
  const d = await fixture.searchIndex();
  return { ...d, waters: [...d.waters, { ...d.waters[0]!, item: "gnis:3062" as ItemId, name: "Vedder River" }] };
} };
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 260)); });
const field = () => screen.getByLabelText(SEARCH_BAR.label) as HTMLInputElement;
const view = () => screen.queryByRole("tablist", { name: "Views of this water" })
  && screen.getAllByRole("tab").filter((t) => t.getAttribute("aria-selected") === "true").map((t) => t.textContent).at(0);

/** Searched over `tab`, the row of `name` tapped once; then `how` opens it. The view it opened on. */
async function open(tab: BrowseTab, name: string, how: () => void) {
  render(<GestureHandlerRootView>
    <Shell source={SOURCE} loader={oneChain()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
           tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={{ ...HOME, tab }} systemBack={() => ({ sync: () => {}, dispose: () => {} })}
           feed={{ index: async () => ({ fetchedAt: new Date().toISOString(), stations: {} }) } as never} spots={[]} onSaveSpot={async () => {}} />
  </GestureHandlerRootView>);
  act(() => { fireEvent.focus(field()); });
  fireEvent.change(field(), { target: { value: name } });
  await settle(); await settle();
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Show ${name}`) }));
  await settle();
  expect([view(), screen.getByTestId("search-open").textContent]).toEqual([null, "Open"]);    // looked at, not opened
  act(how);
  await waitFor(() => expect(view()).not.toBeNull(), { timeout: 20_000 });
  return view();
}
const second = (name: string) => () => { fireEvent.click(screen.getAllByRole("button", { name: new RegExp(`^Open ${name}`) })[0]!); };
const button = () => { fireEvent.click(screen.getByTestId("search-open")); };

describe("(T2100) a water picked in search opens on the tab it was searched from", () => {
  it("one part: a second tap on the row, or Open, goes straight there", async () => {
    const seen: unknown[] = [];
    for (const [tab, how] of [["map", second("Vedder River")], ["map", button], ["conditions", button], ["runs", second("Vedder River")]] as const) {
      seen.push(await open(tab, "Vedder River", how)); cleanup();
    }
    expect(seen).toEqual(["Rules", "Rules", "Conditions", "Facts"]);
  }, 90_000);

  it("several parts: its Map with the list of parts, and the big button leads to that tab", async () => {
    for (const [tab, words, to] of [["conditions", "Show conditions for this part", "Conditions"], ["runs", "Show facts for this part", "Facts"],
                                    ["map", "Show regulations for this part", "Rules"]] as const) {
      expect(await open(tab, "Chilliwack River", button)).toBe("Map");
      await waitFor(() => expect(screen.queryByTestId("water-map-parts-list")).not.toBeNull(), { timeout: 20_000 });
      const big = screen.getByTestId("water-map-regs");
      expect([big.textContent, big.getAttribute("aria-label")]).toEqual([words, words]);
      act(() => { fireEvent.click(big); });
      await waitFor(() => expect(view()).toBe(to));
      cleanup();
    }
  }, 90_000);
});

describe("(T2100) the row", () => {
  const hit = (o: object) => render(<Hit palette={LIGHT} tone={LIGHT.accent} name="Test River" sub="Stream" label="Show Test River on the map"
                                         goLabel="Open Test River" onPress={() => {}} onGo={() => {}} {...o} />);
  const dots = () => screen.queryAllByTestId("hit-dot").map((d) => {
    const s = getComputedStyle(d.firstElementChild!);
    return [d.textContent, s.width, s.height];
  });
  it("each dot has the map key's own word beside it, the dots 10 px", () => {
    const said = (["closed", "own", "base", "no_access"] as const).map((status) => { hit({ status }); const d = dots(); cleanup(); return d; });
    expect(said).toEqual([[["Closed", "10px", "10px"]], [["Its own rules", "10px", "10px"]], [["Region rules only", "10px", "10px"]], [["No access", "10px", "10px"]]]);
    hit({ salmon: ["open", "closed"] });
    expect(dots()).toEqual([["Keep salmon", "10px", "10px"], ["Closed", "10px", "10px"]]);
    cleanup();
    hit({ status: null });
    expect(dots()).toEqual([]);
  });
  it("a tap shows it while it is not picked, and opens it when it is", () => {
    const show = vi.fn(), go = vi.fn();
    for (const selected of [false, true]) {
      hit({ selected, onPress: show, onGo: go });
      fireEvent.click(screen.getAllByRole("button")[0]!);
      cleanup();
    }
    expect([show.mock.calls.length, go.mock.calls.length]).toEqual([1, 1]);
  });
});

// MUTATION: leave the quick second tap to what is under it -> the row now there is picked, or the map beside opens another water
describe("(T2100) two quick taps", () => {
  const HITS = [1, 2].map((n) => ({ item: `gnis:${n}`, name: `Test Creek ${n}`, kind: "stream", matchedAs: null, pieces: 1, size: null, areaHa: null, near: null }));
  function Sheet({ opened }: { opened: (item: string) => void }) {
    const [pick, setPick] = useState(NO_PICK);
    return <SearchSheet open top={0} palette={LIGHT} pick={pick} onAct={(a) => setPick((p) => searchStep(p, a).pick)} onOpenWater={opened} onClose={() => {}}
                        statusIndex={null} source={fixture} session={{ results: { waters: HITS, places: [], pointers: [], query: "test" }, typed: true, busy: false,
                          failed: false, none: false, focus: null, town: { state: "idle" }, size: pick.selected ? "half" : "full" } as never} />;
  }
  it("a tap right after a pick, wherever it lands, opens the picked water; a moment later nothing lies over the list and the map", async () => {
    const opened = vi.fn();
    render(<GestureHandlerRootView><Sheet opened={opened} /></GestureHandlerRootView>);
    expect(screen.queryByTestId("search-second-tap")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Show Test Creek 2/ }));
    const over = screen.getByTestId("search-second-tap");
    expect([over.getAttribute("aria-hidden"), over.style.position, over.style.top, over.style.bottom]).toEqual(["true", "absolute", "0px", "0px"]);
    fireEvent.click(over);
    expect([opened.mock.calls.map((c) => c[0]), screen.queryByTestId("search-second-tap")]).toEqual([["gnis:2"], null]);
    fireEvent.click(screen.getByRole("button", { name: /^Show Test Creek 1/ }));
    await waitFor(() => expect(screen.queryByTestId("search-second-tap")).toBeNull(), { timeout: SECOND_TAP_MS + 1500 });
    expect(opened.mock.calls.length).toBe(1);
  });
});

describe("(T2100) the arrow keys", () => {
  it("the places' line is a stop; the picked water's row leaves search as its Open does", () => {
    const rows = [{ t: "more", key: "more", text: "Show all 6 places" }, { t: "water", key: "w:a", hit: { item: "a", name: "A" }, dup: false, same: null },
                  { t: "water", key: "w:b", hit: { item: "b", name: "B" }, dup: false, same: null }] as unknown as Row[];
    const stops = keyStops(rows, { selected: { kind: "water", item: "a" as never, name: "A" }, town: null });
    expect(stops).toEqual(["more", "w:a", "go:w:a", "w:b"]);
    expect(stops.map((s) => leavesSearch(stops, s))).toEqual([false, true, true, false]);
  });
});
