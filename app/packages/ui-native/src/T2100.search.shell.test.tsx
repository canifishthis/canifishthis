/**
 * (T2100, owner 2026-12-28) A WATER FOUND IN SEARCH, through the real Shell on the regs fixture (the map a stub): the first tap frames it, a
 * second tap on the row, or its button "Open", opens it ("B: Tap twice"); a water of one part on the tab it was searched from, one of several
 * on its Map with the list of parts, whose big button leads to that tab ("A: Conditions"). And the row's own drawing: a word by each dot
 * ("A: Word per row"), the line for the places ("A: Best match"), all of it within the arrow keys' reach.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, createEvent, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SEARCH_BAR } from "@app/core";
import type { ItemId, WaterSource } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { HOME, NO_PICK, searchStep, type BrowseTab } from "@app/ui";
import { LIGHT } from "./theme";
import { SearchSheet, SECOND_TAP_MS } from "./SearchSheet";
import { searchPanelWidth, TOP_BAR } from "./TopBar";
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
}, water: async (item) => (item === "gnis:3062" ? { ...(await fixture.water((await fixture.searchIndex()).waters[0]!.item as ItemId))!, item } : fixture.water(item)) };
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
const second = (name: string) => () => { fireEvent.click(screen.getAllByRole("button", { name: new RegExp(`^${name}`) })[0]!); };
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
    // (T2196, owner 2027-01-02 "Yes, fix all four") searched from Conditions: its Conditions, not the list of parts
    expect(await open("conditions", "Chilliwack River", button)).toBe("Conditions");
    cleanup();
    for (const [tab, words, to] of [["runs", "Show facts for this part", "Facts"],
                                    ["map", "Show rules for this part", "Rules"]] as const) {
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
    expect(said).toEqual([[["Closed", "10px", "10px"]], [["Its own rules", "10px", "10px"]], [["Region rules only", "10px", "10px"]], [["No public access", "10px", "10px"]]]);
    hit({ salmon: ["open", "closed"] });
    expect(dots()).toEqual([["Keep salmon", "10px", "10px"], ["Closed", "10px", "10px"]]);
    cleanup();
    hit({ status: null });
    expect(dots()).toEqual([]);
  });
  // MUTATION: name both "Open Test River" -> two neighbours a screen reader cannot tell apart
  it("aloud: not picked, what a tap shows; picked, the water's name, and beside it the button that opens it", () => {
    const names = (o: object) => { hit(o); const n = screen.getAllByRole("button").map((b) => b.getAttribute("aria-label")); cleanup(); return n; };
    expect([names({ status: "closed" }), names({ status: "closed", selected: true }), names({ selected: true, said: "Test River, near Hope" })]).toEqual([
      ["Show Test River on the map. Closed"], ["Test River. Closed", "Open Test River"], ["Test River, near Hope", "Open Test River"]]);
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

// MUTATION: lay the cover over the whole screen -> the panel's ✕, the bar or another row opens the picked water instead
describe("(T2100) two quick taps", () => {
  const HITS = [1, 2].map((n) => ({ item: `gnis:${n}`, name: `Test Creek ${n}`, kind: "stream", matchedAs: null, pieces: 1, size: null, areaHa: null, near: null }));
  function Sheet({ opened, waters = HITS }: { opened: (item: string) => void; waters?: readonly unknown[] }) {
    const [pick, setPick] = useState(NO_PICK);
    return <SearchSheet open top={60} palette={LIGHT} pick={pick} onAct={(a) => setPick((p) => searchStep(p, a).pick)} onOpenWater={opened} onClose={() => {}}
                        statusIndex={null} source={fixture} session={{ results: { waters, places: [], pointers: [], query: "test" }, gauges: [], typed: true, busy: false,
                          failed: false, none: false, focus: null, town: { state: "idle" }, size: pick.selected ? "half" : "full" } as never} />;
  }
  const wide = (w: number) => { Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: w }); window.dispatchEvent(new Event("resize")); };
  afterEach(() => wide(390));
  const cover = () => screen.queryByTestId("search-second-tap");
  const box = () => { const s = cover()?.style; return s ? [s.left, s.top, s.width, s.height] : null; };
  // MUTATION: ask where the layer is only when tapped -> the cover comes a task later, and a busy page lets the second tap through
  const tap = (n: number, x: number, y: number) => {
    const e = createEvent.click(screen.getByRole("button", { name: new RegExp(`^Show Test Creek ${n}`) }));
    Object.defineProperties(e, { pageX: { value: x }, pageY: { value: y } });
    fireEvent(screen.getByRole("button", { name: new RegExp(`^Show Test Creek ${n}`) }), e);
  };
  it("a second tap on the same place opens the picked water; everywhere else, and a moment later there too, a tap does what it says", async () => {
    const opened = vi.fn();
    render(<GestureHandlerRootView><Sheet opened={opened} /></GestureHandlerRootView>);
    tap(2, 200, 300);
    expect([cover()?.getAttribute("aria-hidden"), box()]).toEqual(["true", ["156px", "256px", "88px", "88px"]]);
    fireEvent.click(cover()!);
    expect([opened.mock.calls.map((c) => c[0]), cover()]).toEqual([["gnis:2"], null]);
    tap(1, 200, 80);
    expect(box()).toEqual(["156px", "68px", "88px", "56px"]);                    // never over the bar, whose bottom edge is at 60
    await waitFor(() => expect(cover()).toBeNull(), { timeout: SECOND_TAP_MS + 1500 });
    expect(opened.mock.calls.length).toBe(1);
  });
  // (T2105) the panel of an upright tablet: beside the map in a wider window the list does not move, so nothing is laid over it
  it("a wide screen's panel: never in the column of its ✕", () => {
    wide(820);
    render(<GestureHandlerRootView><Sheet opened={() => {}} /></GestureHandlerRootView>);
    const edge = TOP_BAR.side + searchPanelWidth(820)!;
    tap(1, edge - 70, 300);
    const [left, , width] = box()!.map(parseFloat);
    expect(left! + width!).toBeLessThanOrEqual(edge - 1.5 - 6 - 44);
  });
  // MUTATION: the list kept when its rows moved -> on the web it scrolls to where the picked row was, and the row stops behind the count line
  it("a list whose rows moved is a new list; one with rows added at its end is the same", () => {
    const sheet = (waters: readonly unknown[]) => <GestureHandlerRootView><Sheet opened={() => {}} waters={waters} /></GestureHandlerRootView>;
    const first = { ...HITS[0]!, item: "gnis:9", name: "Test Lake" }, last = { ...first, item: "gnis:10" };
    const r = render(sheet(HITS)), list = () => screen.getByTestId("search-list"), was = list();
    r.rerender(sheet([...HITS, last]));
    expect(list()).toBe(was);
    r.rerender(sheet([first, ...HITS]));
    expect(list()).not.toBe(was);
  });
  it("the enter key (a click with no place) lays nothing over the list", () => {
    render(<GestureHandlerRootView><Sheet opened={() => {}} /></GestureHandlerRootView>);
    tap(1, 0, 0);
    expect(cover()).toBeNull();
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

describe("(T2200) lakes of one name in the real Shell", () => {
  it("are one row once the map's colouring has said the same of them: the Shell hands search what it read", async () => {
    const twin = (await fixture.searchIndex()).waters[0]!, two = ["wbk:91", "wbk:92"].map((item) => ({ ...twin, item: item as ItemId, name: "Twin Lakes", kind: "lake" as const }));
    const source: WaterSource = { ...fixture, searchIndex: async () => ({ ...await fixture.searchIndex(), waters: two }),
      itemPoints: async () => new Map(two.map((w, i) => [w.item, [-122, 49 + i * 0.001] as const])) as never,
      lakeRules: async (items) => new Map(items.map((i) => [i, { sections: [1], rules: "r" }])) };
    render(<GestureHandlerRootView>
      <Shell source={source} loader={oneChain()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={{ ...HOME, tab: "map" }} systemBack={() => ({ sync: () => {}, dispose: () => {} })}
             status={{ key: "t", load: async () => ({ codeOn: () => "base", waterCodeOn: () => "base", profileCodeOn: () => "base", profileOf: () => null, access: null }) } as never}
             feed={{ index: async () => ({ fetchedAt: new Date().toISOString(), stations: {} }) } as never} spots={[]} onSaveSpot={async () => {}} />
    </GestureHandlerRootView>);
    act(() => { fireEvent.focus(field()); });
    fireEvent.change(field(), { target: { value: "Twin Lakes" } });
    await waitFor(() => expect(screen.getAllByTestId("hit-name").map((n) => n.textContent)).toEqual(["Twin Lakes"]), { timeout: 15_000 });
    expect(screen.getByRole("button", { name: /^Show Twin Lakes, 2 lakes/ })).toBeTruthy();
  }, 20_000);
});
