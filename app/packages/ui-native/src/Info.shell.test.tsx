/**
 * (T261; T1189) THE INFO TAB (key `runs`) THROUGH THE REAL SHELL: its own bottom tab (Rules · Conditions · Facts · Spots · More), the
 * top bar (search, sync, the bell) where it is on every map, the one fish on the map (kept in the store) and the twelve months of the
 * small card painting the map by slot and pentad, and a tap OPENING THE WATER'S CARD ON ITS INFO VIEW
 * (the runs sheet is gone, T1189): the year chart and DFO's counts ("No counts" for a PSF run) are the card's Info body. The
 * Rules tab does not offer Run timing.
 *
 * The map renderer is replaced by a line saying what it was handed (no WebGL in jsdom); the feed is a stub source
 * holding a two-run fixture bound to the tiles' atlas.
 */
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { decodeLakeFacts, parseRunTimingIndex, RunTimingFacts, type PaintDoc, type RunsDoc, type StatusIndex } from "@app/core";
import { parseManifest, type RunTimingSource } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { HOME, openWater, reduce, type PairingInput, type Route, type StatusSource } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./MapScreen", async () => {
  // (T566) a map says the look it was handed is drawn (MapProps.onLookDrawn): the key under it follows that word
  const { useEffect } = await import("react");
  const Drawn = ({ k, on }: { k?: string; on?: (k: string) => void }) => { useEffect(() => { if (k !== undefined) on?.(k); }, [k, on]); return null; };
  return {
  MapScreen: (p: { lookKey?: string; onLookDrawn?: (k: string) => void; runs?: { slots: readonly number[]; pentad: number } | null; modes?: { stream: string; basin: string };
                   onPressFeature?: (l: string, id: number) => void; corner?: ReactNode;
                   onPressObstacle?: unknown; onMoved?: (at: { lon: number; lat: number; zoom: number }) => void }) =>
    <View>
      <Drawn k={p.lookKey} on={p.onLookDrawn} />
      {p.corner}
      <Text testID="map-runs">{p.runs ? `${p.runs.slots.join(",")}:${p.runs.pentad}` : "no runs"}</Text>
      <Text testID="map-obstacle">{p.onPressObstacle ? "asked" : "not asked"}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="zoom the map out" onPress={() => p.onMoved?.({ lon: -122, lat: 49, zoom: 7 })}><Text>out</Text></Pressable>
      <Text testID="map-modes">{`${p.modes?.stream} ${p.modes?.basin}`}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="tap the map"
                 onPress={() => { void p.onPressFeature?.("streams", 15); }}><Text>map</Text></Pressable>
    </View>,
  };
});
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
const { Shell } = await import("./Shell");

const H = "d768d6e135e62b99";
const SLOTS = ["Chinook", "Chum", "Coho", "Pink (even)", "Pink (odd)", "Sockeye", "Steelhead"];
const hex = (ps: number[]) => ps.reduce((h, p) => h | (1n << BigInt(p)), 0n).toString(16).padStart(19, "0");
const RUNS: RunsDoc = {
  format: "runtiming-runs/1", slots: SLOTS, default: 6, relations: ["spawning", "passage", "observed"],
  relation_words: { spawning: "Spawns in this watershed", passage: "Passes through here",
                    observed: "Seen in this stream (DFO spawner surveys)" },
  sources: {
    psf: { credit: "Pacific Salmon Foundation (Salmon Watersheds Program)", title: "t", dataset: "d", updated: null,
           fetched: null, terms: "From the Pacific Salmon Explorer.", url: "u" },
    dfo: { credit: "Fisheries and Oceans Canada", title: "t", dataset: "d", updated: null, fetched: null,
           terms: "Contains information licensed under the Open Government Licence – Canada.", url: "u" },
  },
  runs: [
    { id: "psf:1", src: "psf", sp: "Steelhead", slot: 6, name: "Chilliwack Winter", label: "winter", months: 0,
      pentads: hex([56, 57, 58, 59]) },
    { id: "dfo:9:Coho:-", src: "dfo", sp: "Coho", slot: 2, name: "Chilliwack River", months: 0, pentads: hex([58, 60]),
      years: [12, 2001, 2024], n: [[2020, 2600], [2021, 3100], [2022, 2900]], na: [[2021, 1500], [2022, 800]] },
  ],
};
const PAINT: PaintDoc = {
  format: "runtiming-paint/1", section_handles: H, tile_version: `${H}.aaa`, runs_sha256: "s",
  profiles: [{ r: [1, 5], s: 0, m: [] }], sid: [15], p: [0], km: [0],
  basins: { ids: ["CHWK"], m: [[[2, hex([58]), hex([])], [6, hex([]), hex([56])]]] },
};
const INDEX = parseRunTimingIndex({ format: "runtiming-index/1", built_at: "2026-10-29T00:00:00Z", section_handles: H,
  tile_version: `${H}.aaa`, sources: {}, files: { runs: { url: "r", bytes: 1, sha256: "s" },
                                                  paint: { url: "p", bytes: 1, sha256: "q" } } })!;
const FEED: RunTimingSource = { latest: async () => ({ facts: new RunTimingFacts(INDEX, RUNS, PAINT), from: "live" }) };

const STATUS_INDEX = { handles: H, reachDigest: "", sections: 0, waters: 0, profiles: 0, codeOn: () => "base",
  profileOf: () => null, profileCodeOn: () => "base", waterCodeOn: () => "base" } as unknown as StatusIndex;
const STATUS: StatusSource = { key: "t255-status", load: async () => STATUS_INDEX };
const PAIRING: PairingInput = {
  kind: "release",
  manifest: parseManifest({
    format: "app-manifest/2", data_release: "r-t255",
    tiles: { compatible: [`${H}.*`], assets: null, mask: null,
             current: { id: `${H}.aaa`, url: `tiles/${H}.aaa/atlas.pmtiles`, bytes: 1, sha256: "x" } },
    basemap: null, files: {}, regulations: { valid_until: null, versions: null },
  }),
  held: { tiles: null, basemap: null, release: "r-1", files: {} },
};

beforeAll(() => {
  // Wed Oct 21 2026: pentad 58 (Oct 18–22); only the clock is faked, the render's timers still run
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 9, 21, 9, 30) });
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
});
afterAll(() => { vi.useRealTimers(); });
afterEach(cleanup);

const slidOut = () => act(() => {
  for (const el of document.querySelectorAll("div"))
    for (const type of ["animationend", "webkitAnimationEnd"]) el.dispatchEvent(new Event(type, { bubbles: true }));
});

describe("(T261, T1189) the Info tab", () => {
  it("its own tab and top bar; the fish and the month paint the map; a tap opens the card on Info, with counts", async () => {
    const kept: { text: string | null } = { text: null };
    const store = { read: () => kept.text, write: (t: string) => { kept.text = t; } };
    render(
      <GestureHandlerRootView>
        <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME}
               status={STATUS} pairing={PAIRING} runTiming={FEED} runSpeciesStore={store} />
      </GestureHandlerRootView>);
    const bar = () => screen.getAllByRole("tab").map((t) => `${t.getAttribute("aria-label")}${
      t.getAttribute("aria-selected") === "true" ? "*" : ""}`).join(" ");
    // the Map tab: no Run timing among its switches any more
    await waitFor(() => expect(screen.getByTestId("map-modes").textContent).toBe("profile plain"));
    expect(screen.queryByRole("radio", { name: "Run timing" })).toBeNull();
    const topOnMap = [!!screen.queryByTestId("top-bar"), !!screen.queryByTestId("inseason-bell")];

    act(() => { fireEvent.click(screen.getByRole("tab", { name: "Facts" })); });
    await waitFor(() => expect(screen.getByTestId("map-runs").textContent).toBe("6:58"));
    // (T566) the Runs key follows the map's word that the runs look is drawn (the stub says so at once)
    await waitFor(() => expect(screen.getByTestId("facts-run-chart")).toBeTruthy());
    act(() => { fireEvent.click(screen.getByTestId("facts-card-pick")); });
    // (T397) no ancestor of the species row is a zero-height box: Android hands a native drag (the row's sideways
    // scroll) only to a view inside its parent's bounds
    for (let e: HTMLElement | null = screen.getByTestId("run-species"); e; e = e.parentElement) expect(e.style.height).not.toBe("0px");
    /** the month that is chosen, as it is read out */
    const month = () => within(screen.getByTestId("facts-run-chart")).getAllByRole("radio").filter((m) => m.getAttribute("aria-checked") === "true").map((m) => m.getAttribute("aria-label")).join();
    const seen: string[] = [bar(), `top ${[!!screen.queryByTestId("top-bar"), !!screen.queryByTestId("inseason-bell")]}`,
                            screen.getByTestId("map-modes").textContent!, month()];
    // (T2120) a tap shows that fish alone, is kept, and shuts the pictures; "All fish" shows every fish
    const pick = (id: string) => { if (!screen.queryByTestId("run-species")) act(() => { fireEvent.click(screen.getByTestId("facts-card-pick")); }); act(() => { fireEvent.click(screen.getByTestId(`run-species-${id}`)); }); };
    pick("Coho");
    await waitFor(() => expect(screen.getByTestId("map-runs").textContent).toBe("2:58"));
    seen.push(`kept ${kept.text}`, screen.getByTestId("facts-card-pick").getAttribute("aria-label")!, `${screen.queryByTestId("run-species")}`);
    pick("all");
    await waitFor(() => expect(screen.getByTestId("map-runs").textContent).toMatch(/^\d(,\d)+:58$/));
    seen.push(screen.getByTestId("facts-card-pick").getAttribute("aria-label")!);
    pick("Coho");
    await waitFor(() => expect(screen.getByTestId("map-runs").textContent).toBe("2:58"));
    // another month is its middle (painted after the throttle); the month we are in is today again
    act(() => { fireEvent.click(screen.getByTestId("facts-card-month-9")); });
    seen.push(month());
    await waitFor(() => expect(screen.getByTestId("map-runs").textContent).toBe("2:52"));
    act(() => { fireEvent.click(screen.getByTestId("facts-card-month-10")); });
    await waitFor(() => expect(screen.getByTestId("map-runs").textContent).toBe("2:58"));
    seen.push(month());

    // a tap: the water's card opens ON INFO (one route, no second sheet); coho first (chosen), its counts; the PSF steelhead run says no counts
    await act(async () => { fireEvent.click(screen.getByLabelText("tap the map")); });
    slidOut();
    const sheet = await screen.findByTestId("water-info");
    seen.push(`card on ${screen.getAllByRole("tab").filter((t) => t.getAttribute("aria-selected") === "true").map((t) => t.getAttribute("aria-label")).join()}`);
    // (T1332, F5) the river's runs are ONE table: a row per fish, every species' (the chosen first no longer: the card's order)
    fireEvent.click(await within(sheet).findByTestId("facts-open-runs"));
    const sheetPage = await screen.findByTestId("facts-page");
    seen.push(within(sheetPage).getAllByTestId("runs-fish").map((r) => within(r).getAllByRole("button")[0]!.getAttribute("aria-label")).join(" | "));
    // a tap on a fish opens its lanes (its counts as the run rows said them), a second tap closes
    act(() => { fireEvent.click(within(sheetPage).getByTestId("runs-fish-CO")); });
    seen.push(within(sheetPage).getByTestId("runs-lanes").textContent!.replace(/[JFMASOND]{12}/, "|months|"));
    act(() => { fireEvent.click(within(sheetPage).getByTestId("runs-fish-CO")); });
    seen.push(`${within(sheetPage).queryAllByTestId("runs-lanes").length}`);

    expect(topOnMap).toEqual([true, topOnMap[1]]);
    expect(seen).toEqual([
      "Rules Conditions Facts* Spots More",
      `top true,${topOnMap[1]}`,                                  // the bell is where it is on the Map tab
      "runs runs",
      "October, Now",
      'kept ["Coho"]',
      "Fish: Coho",
      "null",
      "Fish: All fish",
      "September",
      "October, Now",
      "card on Facts",
      "Steelhead. Coming in from the sea. Winter: Oct. | Coho salmon. In the water Oct 18–22. Run: Oct.",
      "RunComing in from the sea, or counted here|months|Chilliwack River · Seen in this stream (DFO spawner surveys)"
        + "Total spawners2020–2022Latest count 2,900 (2022)Adult spawners2021–2022Latest count 800 (2022)These dates come from 12 survey years, 2001–2024.",
      "0",
    ]);
  }, 40_000);
});

describe("(T1189) run timing is read when asked, by the one hook, from either way in", () => {
  const asks = { n: 0 };
  const COUNTED: RunTimingSource = { latest: async () => { asks.n += 1; return FEED.latest(); } };
  const mount = (route: Route = HOME) => render(
    <GestureHandlerRootView>
      <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={route as never} status={STATUS} pairing={PAIRING} runTiming={COUNTED} />
    </GestureHandlerRootView>);

  it("the Rules map asks nothing; the Info tab asks once", async () => {
    asks.n = 0;
    mount();
    await waitFor(() => expect(screen.getByTestId("map-modes").textContent).toBe("profile plain"));
    expect(asks.n).toBe(0);
    act(() => { fireEvent.click(screen.getByRole("tab", { name: "Facts" })); });
    await waitFor(() => expect(asks.n).toBe(1));
  });

  it("a card opened on Info (a link, a search) asks it too, and opened on Rules it asks nothing", async () => {
    asks.n = 0;
    const item = "gnis:8634";   // the fixture release's water, as NavRail.shell.test opens it
    const rules = mount(reduce(HOME, openWater({ item: item as never, part: null, view: "regs" })));
    await new Promise((r) => setTimeout(r, 400));
    expect(asks.n).toBe(0);
    rules.unmount();
    mount(reduce(HOME, openWater({ item: item as never, part: null, view: "info" })));
    await waitFor(() => expect(asks.n).toBe(1));
    await screen.findByTestId("water-info");
  });
});

describe("(T1681) a tap on every map tab", () => {
  // one surveyed lake, so the release has a Depth map to pick (the bytes `T1506.facts-window.test.tsx` reads)
  const LAKES = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...H.match(/../g)!.map((x) => parseInt(x, 16)), 0, 2, 12, 2, 0,
                                                 0xd0, 0x2f, 0xb3, 0x0f, 2, 1, 1, 0, 0, 0, 0]), H);
  const mount = () => render(
    <GestureHandlerRootView>
      <Shell source={{ ...makeFixtureSource(), lakeFacts: async () => LAKES }} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME}
             status={STATUS} pairing={PAIRING} runTiming={FEED} runSpeciesStore={{ read: () => null, write: () => {} }} />
    </GestureHandlerRootView>);

  it("a fish obstacle mark is asked on Rules, Conditions and Facts alike", async () => {
    mount();
    const seen: string[] = [];
    for (const name of ["Rules", "Conditions", "Facts"]) {
      act(() => { fireEvent.click(screen.getByRole("tab", { name })); });
      await waitFor(() => expect(screen.getByRole("tab", { name }).getAttribute("aria-selected")).toBe("true"));
      seen.push(`${name} ${screen.getByTestId("map-obstacle").textContent}`);
    }
    expect(seen).toEqual(["Rules asked", "Conditions asked", "Facts asked"]);
  });

  it("Facts, zoomed out, from Runs to Depth: a tap opens the water (it still followed the Runs map's rule)", async () => {
    mount();
    act(() => { fireEvent.click(screen.getByRole("tab", { name: "Facts" })); });
    await waitFor(() => expect(screen.getByTestId("map-runs").textContent).toBe("6:58"));
    act(() => { fireEvent.click(screen.getByLabelText("zoom the map out")); });
    act(() => { fireEvent.click(screen.getByRole("radio", { name: "Depth: lakes with a depth survey" })); });
    await act(async () => { fireEvent.click(screen.getByLabelText("tap the map")); });
    slidOut();
    expect(await screen.findByTestId("water-info")).toBeTruthy();
  });
});
