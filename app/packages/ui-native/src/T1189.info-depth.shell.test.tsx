/**
 * (T1189 lane ii; T1269) THE INFO PICKER'S DEPTH SEGMENT AND THE LAKE'S INFO VIEW, THROUGH THE REAL SHELL.
 *   - a fresh start asks the release for no lake file; opening the Info map asks once (the picker has to know whether Depth exists);
 *   - while it is read the picker says "Checking" on a greyed Depth cell; a file that is there and unreadable says "Could not load"
 *     and a fault line; a release with no file draws no Depth segment (a Runs label only); Stocked is never drawn;
 *   - with the file: Runs | Depth, a real two-segment radio group; (T1288, owner: "Depth will only be on the info map") Depth is the
 *     Info tab's OWN state: it never writes the saved layer choice, the Rules and Conditions maps are never tinted by it, an old saved
 *     Depth choice is Regulations; the map is handed the tint and the depth lines, the foot shows the depth key (no "Chart only" row:
 *     no chart-only lake) and no credit line of its own ("© only": the map's © list names it while depth is drawn);
 *     Runs puts the runs and their key back;
 *   - a card's Info view for a lake: the depth block, in the states loading / failed / a fact / none.
 * The map renderer is replaced by a line saying what it was handed (no WebGL in jsdom).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { decodeLakeFacts, LakeFactsError, LAYER_DEFAULTS, saveLayers, type LakeFacts, type PaintDoc, type RunsDoc, type StatusIndex,
         parseRunTimingIndex, RunTimingFacts } from "@app/core";
import { parseManifest, type RunTimingSource, type ItemId, type SectionId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { HOME, type PairingInput, type StatusSource } from "@app/ui";
import { LIGHT } from "./theme";

const HANDLES = [0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99];
const H = "d768d6e135e62b99";
/** lakes/2 as the pipeline's writer makes it: two digitised lakes (sections 12 and 3 + 0 = 12, 15), no stocking. */
const FILE = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...HANDLES, 0, 2, 12, 2, 0, 0, 0, 0, 3, 2, 0, 0, 0, 0]), H);

type Stub = { fit?: unknown; onPressFeature?: (l: string, id: number) => void; view?: string; groups?: Record<string, boolean>; modes?: { stream: string; lake: string }; lakes?: { facts: LakeFacts } | null; lookKey?: string; onLookDrawn?: (k: string) => void };
vi.mock("./MapScreen", async () => {
  // (T566) a map says the look it was handed is drawn (MapProps.onLookDrawn): the key under it follows that word
  const { useEffect } = await import("react");
  const Drawn = ({ k, on }: { k?: string; on?: (k: string) => void }) => { useEffect(() => { if (k !== undefined) on?.(k); }, [k, on]); return null; };
  return {
    MapScreen: (p: Stub) =>
      <View>
        <Drawn k={p.lookKey} on={p.onLookDrawn} />
        <Text testID="map-modes">{`${p.modes?.stream} ${p.modes?.lake}`}</Text>
        <Text testID="map-look">{JSON.stringify({ view: p.view, modes: p.modes, groups: p.groups })}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="tap the map" onPress={() => { void p.onPressFeature?.("streams", 15); }}><Text>map</Text></Pressable>
        <Text testID="map-fit">{JSON.stringify(p.fit ?? null)}</Text>
        <Text testID="map-lakes">{p.lakes ? `lakes ${p.lakes.facts.surveyed} surveyed` : "no lakes"}</Text>
      </View>,
  };
});
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("./MiniMap", () => ({ MiniMap: () => null }));   // (T1297) the card's pinned map: no WebGL in jsdom
const { Shell } = await import("./Shell");
const { WaterInfo } = await import("./WaterViews");

const SLOTS = ["Chinook", "Chum", "Coho", "Pink (even)", "Pink (odd)", "Sockeye", "Steelhead"];
const hex = (ps: number[]) => ps.reduce((h, p) => h | (1n << BigInt(p)), 0n).toString(16).padStart(19, "0");
const RUNS: RunsDoc = {
  format: "runtiming-runs/1", slots: SLOTS, default: 6, relations: ["spawning", "passage", "observed"],
  relation_words: { spawning: "s", passage: "p", observed: "o" },
  sources: { psf: { credit: "PSF", title: "t", dataset: "d", updated: null, fetched: null, terms: "t", url: "u" } },
  runs: [{ id: "psf:1", src: "psf", sp: "Steelhead", slot: 6, name: "Chilliwack Winter", label: "winter", months: 0, pentads: hex([56, 57, 58, 59]) }],
};
const PAINT: PaintDoc = { format: "runtiming-paint/1", section_handles: H, tile_version: `${H}.aaa`, runs_sha256: "s",
  profiles: [{ r: [0], s: 0, m: [] }], sid: [15], p: [0], km: [0], basins: { ids: [], m: [] } };
const RT_INDEX = parseRunTimingIndex({ format: "runtiming-index/1", built_at: "2026-10-29T00:00:00Z", section_handles: H,
  tile_version: `${H}.aaa`, sources: {}, files: { runs: { url: "r", bytes: 1, sha256: "s" }, paint: { url: "p", bytes: 1, sha256: "q" } } })!;
const FEED: RunTimingSource = { latest: async () => ({ facts: new RunTimingFacts(RT_INDEX, RUNS, PAINT), from: "live" }) };

const INDEX = { handles: H, reachDigest: "", sections: 0, waters: 0, profiles: 0, codeOn: () => "base",
                profileOf: () => null, profileCodeOn: () => "base", waterCodeOn: () => "base" } as unknown as StatusIndex;
const STATUS: StatusSource = { key: "t1189-depth-status", load: async () => INDEX };
const PAIRING: PairingInput = {
  kind: "release",
  manifest: parseManifest({
    format: "app-manifest/2", data_release: "r-t1189d",
    tiles: { compatible: [`${H}.*`], assets: null, mask: null,
             current: { id: `${H}.aaa`, url: `tiles/${H}.aaa/atlas.pmtiles`, bytes: 1, sha256: "x" } },
    basemap: null, files: {}, regulations: { valid_until: null, versions: null },
  }),
  held: { tiles: null, basemap: null, release: "r-1", files: {} },
};

beforeAll(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
});
afterEach(cleanup);
afterAll(() => vi.restoreAllMocks());

/** `answer` is the lake file's read (a promise the test settles, or a function), counted; `kept` is the saved layer choice. */
function mount(answer: () => Promise<LakeFacts | null>, kept?: { text: string | null }) {
  const asked = { n: 0 };
  const source = { ...makeFixtureSource(), lakeFacts: () => { asked.n += 1; return answer(); } };
  const store = kept ? { read: () => kept.text, write: (t: string) => { kept.text = t; } } : undefined;
  render(
    <GestureHandlerRootView>
      <Shell source={source} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME} status={STATUS} pairing={PAIRING}
             runTiming={FEED} layerStore={store} />
    </GestureHandlerRootView>);
  return asked;
}
const settle = () => act(async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); });
const openInfo = () => act(() => { fireEvent.click(screen.getByRole("tab", { name: "Facts" })); });
const cell = (name: RegExp | string) => screen.getByRole("radio", { name });
const modes = () => screen.getByTestId("map-modes").textContent;
const goTab = (name: string) => act(() => { fireEvent.click(screen.getByRole("tab", { name })); });
/**
 * Is what the map was handed what its © list credits Lake depth for? The credit is drawn "whenever depth lines or tint are on screen"
 * (`@app/map` credits.ts: `groups.depth === true || a lake mode "surveyed"`, pinned there on both styles); so the pin here is the two inputs
 * that condition reads, as the Shell hands them to the map.
 */
const creditsDepth = () => {
  const look = JSON.parse(screen.getByTestId("map-look").textContent!) as { modes: Record<string, string>; groups?: Record<string, boolean> };
  return look.groups?.depth === true || Object.values(look.modes).includes("surveyed");
};
/** The depth group as the map is handed it. (T1743) A look that leaves it out is `undefined`, not off: the web map would go on drawing it. */
const depthLines = () => (JSON.parse(screen.getByTestId("map-look").textContent!) as { groups?: Record<string, boolean> }).groups?.depth;

describe("the Info picker's Depth segment (T1189 lane ii)", () => {
  it("a fresh start asks for nothing; opening Info asks once; with the file the picker is Runs | Depth, Runs chosen", async () => {
    const asked = mount(async () => FILE);
    await waitFor(() => expect(modes()).toBeTruthy());
    await settle();
    expect(asked.n).toBe(0);
    openInfo();
    await waitFor(() => expect(asked.n).toBe(1));
    await waitFor(() => expect(screen.getByRole("radiogroup", { name: "Facts on the map" })).toBeTruthy());
    // the Depth cell is named "... Checking" until the file's read settles: wait for its plain name (a slow runner shows the gap)
    await waitFor(() => expect(cell("Depth: lakes with a depth survey")).toBeTruthy());
    expect([cell("Runs: when fish come in from the sea").getAttribute("aria-checked"), cell("Depth: lakes with a depth survey").getAttribute("aria-checked"),
            screen.queryByRole("radio", { name: /Stocked/ })]).toEqual(["true", "false", null]);
    // Runs is today's Info map: the species row, and the runs key in the key card the one Key chip opens (T1401)
    act(() => { fireEvent.click(screen.getByTestId("map-key-chip")); });
    expect([/Coming in/.test(screen.queryByTestId("map-key-card")?.textContent ?? ""), !!screen.queryByTestId("facts-card-pick"), !!screen.queryByTestId("info-depth-credit")]).toEqual([true, true, false]);
  });

  it("Depth chosen: the lakes are handed the tint and the depth lines, the rest quiet grey (T2144); the foot shows the depth key and NO credit line of its own; Runs puts the runs back", async () => {
    mount(async () => FILE);
    openInfo();
    await waitFor(() => expect(screen.getByRole("radiogroup", { name: "Facts on the map" })).toBeTruthy());
    await waitFor(() => expect(modes()).toBe("runs runs"));
    act(() => { fireEvent.click(cell("Depth: lakes with a depth survey")); });
    await waitFor(() => expect(modes()).toBe("quiet surveyed"));
    act(() => { fireEvent.click(screen.getByTestId("map-key-chip")); });   // (T1401) the key is the card the Key chip opens
    const foot = screen.getByTestId("map-key-card").textContent!;
    expect([cell("Depth: lakes with a depth survey").getAttribute("aria-checked"), cell("Runs: when fish come in from the sea").getAttribute("aria-checked")]).toEqual(["true", "false"]);
    // the key's few words (B: no "Chart only" row, there being no chart-only lake) and the lines' entries, whole
    expect(foot).toContain("Depth lines");
    expect(foot).toContain("No depth lines");
    expect(foot).not.toContain("Chart only");
    expect(foot).not.toContain("Depth line, in metres");   // (T1856) the map draws no depth line
    // (T1289 joined, T1297) the colour bands' own key under the lines: 13 steps and the "Not charted" hatch
    expect([screen.getAllByTestId("legend-depth-band").length, !!screen.queryByTestId("legend-depth-uncharted")]).toEqual([13, true]);
    // "© only" (owner 2026-11-28): the foot carries no second copy of the credit; the map's © list does, while depth is drawn
    expect([!!screen.queryByTestId("info-depth-credit"), foot.includes("Province of British Columbia"), depthLines(), creditsDepth()]).toEqual([false, false, true, true]);
    expect([/Coming in/.test(screen.queryByTestId("map-key-card")?.textContent ?? ""), !!screen.queryByTestId("facts-card-pick")]).toEqual([false, false]);
    act(() => { fireEvent.click(cell("Runs: when fish come in from the sea")); });
    await waitFor(() => expect(modes()).toBe("runs runs"));
    expect(screen.queryByTestId("map-key-card")).toBeNull();               // another map shuts the key: it was the last one's
    act(() => { fireEvent.click(screen.getByTestId("map-key-chip")); });
    expect([/Coming in/.test(screen.queryByTestId("map-key-card")?.textContent ?? ""), !!screen.queryByTestId("facts-card-pick"), !!screen.queryByTestId("info-depth-credit")]).toEqual([true, true, false]);
  });

  it("Depth on Info is the Info tab's OWN state: the saved layer choice is never written, the Rules and Conditions maps are never tinted, Info keeps it for the session", async () => {
    const writes: string[] = [];
    const kept: { text: string | null } = { text: saveLayers({ ...LAYER_DEFAULTS, ground: "ground.map" }) };
    const before = kept.text;
    const source = { ...makeFixtureSource(), lakeFacts: async () => FILE };
    render(
      <GestureHandlerRootView>
        <Shell source={source} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME} status={STATUS} pairing={PAIRING}
               runTiming={FEED} layerStore={{ read: () => kept.text, write: (t: string) => { writes.push(t); kept.text = t; } }} />
      </GestureHandlerRootView>);
    openInfo();
    await waitFor(() => expect(cell("Depth: lakes with a depth survey").getAttribute("aria-disabled")).not.toBe("true"));
    act(() => { fireEvent.click(cell("Depth: lakes with a depth survey")); });
    await waitFor(() => expect(modes()).toBe("quiet surveyed"));
    // the Rules map and the Conditions map: no tint, no depth lines, no credit; the one saved choice untouched
    goTab("Rules");
    await waitFor(() => expect(modes()).not.toContain("surveyed"));
    expect([depthLines(), creditsDepth()]).toEqual([false, false]);
    goTab("Conditions");
    await waitFor(() => expect(modes()).toBe("standing standing"));
    expect([depthLines(), creditsDepth()]).toEqual([false, false]);
    // back on Info the pick is still Depth (the session's memory) and its credit is back with it
    openInfo();
    await waitFor(() => expect(modes()).toBe("quiet surveyed"));
    expect([cell("Depth: lakes with a depth survey").getAttribute("aria-checked"), creditsDepth()]).toEqual(["true", true]);
    // Runs on Info does not overwrite anything either
    act(() => { fireEvent.click(cell("Runs: when fish come in from the sea")); });
    await waitFor(() => expect(modes()).toBe("runs runs"));
    expect([writes, kept.text === before, creditsDepth()]).toEqual([[], true, false]);
  });

  it("a kept Stocked-or-other layer choice is not overwritten by Info's Runs | Depth either", async () => {
    const kept: { text: string | null } = { text: saveLayers({ ...LAYER_DEFAULTS, on: { ...LAYER_DEFAULTS.on, "overlay.private": true } }) };
    const before = kept.text;
    mount(async () => FILE, kept);
    openInfo();
    await waitFor(() => expect(cell("Depth: lakes with a depth survey").getAttribute("aria-disabled")).not.toBe("true"));
    act(() => { fireEvent.click(cell("Depth: lakes with a depth survey")); });
    await waitFor(() => expect(modes()).toBe("quiet surveyed"));
    act(() => { fireEvent.click(cell("Runs: when fish come in from the sea")); });
    await waitFor(() => expect(modes()).toBe("runs runs"));
    expect(kept.text).toBe(before);
  });

  it("an old saved Depth colouring (0.9.x): Regulations on the Rules map, Info opens on Runs; nothing is tinted until Depth is chosen on Info", async () => {
    const kept: { text: string | null } = { text: JSON.stringify({ show: "show.discharge", ground: "ground.map", water: "water.depth", on: { "overlay.contours": true } }) };
    mount(async () => FILE, kept);
    openInfo();
    await waitFor(() => expect(screen.getByRole("radiogroup", { name: "Facts on the map" })).toBeTruthy());
    await waitFor(() => expect(modes()).toBe("runs runs")); // the map follows the tab a tick later; a slow runner shows the gap
    expect([modes(), cell("Runs: when fish come in from the sea").getAttribute("aria-checked"), depthLines()]).toEqual(["runs runs", "true", false]);
    goTab("Rules");
    await waitFor(() => expect(modes()).not.toContain("surveyed"));
    expect(depthLines()).toBe(false);
  });

  it("while the file is read the Depth cell says 'Checking' (greyed, busy), never absent and never 'No data yet'", async () => {
    let done: (f: LakeFacts) => void = () => {};
    mount(() => new Promise<LakeFacts>((r) => { done = r; }));
    await settle();
    openInfo();
    await waitFor(() => expect(cell(/^Depth: lakes with a depth survey. Checking$/)).toBeTruthy());
    const depth = cell(/^Depth/);
    await waitFor(() => expect(modes()).toBe("runs runs")); // the map follows the tab a tick later; a slow runner shows the gap
    expect([depth.getAttribute("aria-disabled"), depth.getAttribute("aria-busy"), depth.textContent?.includes("Checking"), modes()]).toEqual(["true", "true", true, "runs runs"]);
    await act(async () => { done(FILE); await Promise.resolve(); });
    await waitFor(() => expect(cell("Depth: lakes with a depth survey").getAttribute("aria-disabled")).not.toBe("true"));
  });

  it("a file that is there and cannot be read: 'Could not load' on the greyed cell and a fault line", async () => {
    mount(async () => { throw new LakeFactsError(`lake facts: built for handles 0000000000000000, not ${H}`); });
    await settle();
    openInfo();
    await waitFor(() => expect(screen.getByTestId("info-depth-fault")).toBeTruthy());
    expect([screen.getByTestId("info-depth-fault").textContent, cell(/^Depth/).textContent?.includes("Could not load"), cell(/^Depth/).getAttribute("aria-disabled")]).toEqual(
      ["This layer is off. The app could not load the lake data. This is an error in the app. The data is not missing.", true, "true"]);
  });

  it("a release with no lake file: no Depth segment at all, the picker is the plain Runs label (the one legitimate no-data)", async () => {
    const asked = mount(async () => null);
    await settle();
    openInfo();
    await waitFor(() => expect(asked.n).toBe(1));
    await waitFor(() => expect(screen.getByTestId("info-show").textContent).toBe("Runs"));
    expect([screen.queryByTestId("info-show-runs"), screen.queryByTestId("info-depth-fault")]).toEqual([null, null]);
  });

  it("a release with no lake file and an old saved Depth: the picker is Runs, nothing is tinted", async () => {
    mount(async () => null, { text: JSON.stringify({ water: "water.depth" }) });
    openInfo();
    await waitFor(() => expect(screen.getByTestId("info-show").textContent).toBe("Runs"));
    await waitFor(() => expect(modes()).toBe("runs runs")); // the map follows the tab a tick later; a slow runner shows the gap
    expect(modes()).toBe("runs runs");
  });
});

describe("a lake's Info view: the depth block (T1189 lane ii)", () => {
  const LAKE = "gnis:lake" as ItemId;
  const asLake = (sections: number[]) => {
    const base = makeFixtureSource();
    return { ...base, water: async () => ({ item: LAKE, name: "Test Lake", kind: "lake", sections: sections as unknown as SectionId[] }) };
  };
  const runs = { facts: null, problem: null, loading: false, chosen: [], pentad: 58 } as never;
  const view = async (source: ReturnType<typeof asLake>, file: string, facts: LakeFacts | null, sid = 12) => {
    render(<WaterInfo source={source as never} item={LAKE} tapSid={sid as SectionId} palette={LIGHT} runs={runs} offered lakes={{ file, facts }} />);
    await screen.findByTestId("water-info");
  };
  const block = () => [screen.queryByTestId("info-depth-fact")?.textContent, screen.queryByTestId("info-depth-loading")?.textContent,
                       screen.queryByTestId("info-depth-failed")?.textContent, !!screen.queryByTestId("info-depth")];

  it("(T1297) a lake whose depth lines are drawn: its Depth chart section says what the file carries (metres AND feet), a value it lacks is no row", async () => {
    const CHARTED = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...HANDLES, 0, 1, 12, 2, 0, 0xd0, 0x2f, 0xb3, 0x0f, 2]), H);
    await view(asLake([12]), "ready", CHARTED);
    fireEvent.click(await screen.findByTestId("info-more-toggle"));
    await waitFor(() => expect(screen.getByTestId("info-depth-deepest").textContent).toBe("Deepest chart line61 m"));
    expect([screen.getByTestId("info-depth-year").textContent, screen.getByTestId("info-depth-units").textContent])
      .toEqual(["Chart dated1971", "Chart depths are inFeet"]);
    cleanup();
    await view(asLake([12]), "ready", FILE);
    fireEvent.click(await screen.findByTestId("info-more-toggle"));    // digitised, the chart says nothing of its depth, year or units: no rows, never "unknown"
    await waitFor(() => expect(screen.getByTestId("info-depth")).toBeTruthy());
    expect([screen.queryByTestId("info-depth-deepest"), screen.queryByTestId("info-depth-year"), screen.queryByTestId("info-depth-units")]).toEqual([null, null, null]);
  });
  it("loading and failed are said; a lake the file does not list, no file, or a river: no block, not 'unknown'", async () => {
    await view(asLake([12]), "loading", null);
    await waitFor(() => expect(block()).toEqual([undefined, "Checking this lake's depth data…", undefined, true]));
    cleanup();
    await view(asLake([12]), "failed", null);
    await waitFor(() => expect(block()).toEqual([undefined, undefined, "The app cannot show lake depths. The app could not read the depth file. This is an error in the app. The depths are not missing.", true]));
    cleanup();
    await view(asLake([99]), "ready", FILE);
    await waitFor(() => expect(block()).toEqual([undefined, undefined, undefined, false]));
    cleanup();
    await view(asLake([12]), "none", null);
    expect(block()).toEqual([undefined, undefined, undefined, false]);
    cleanup();
    const river = { ...makeFixtureSource(), water: async () => ({ item: LAKE, name: "A River", kind: "stream", sections: [12 as unknown as SectionId] }) };
    await view(river as never, "ready", FILE);
    expect(block()).toEqual([undefined, undefined, undefined, false]);
  });
});

describe("(T1297) a card's Show on map frames the KEPT browse map on the water", () => {
  it("the map under the card is handed the water's box as its fit (a camera ref is read only at mount), Depth chosen, the Info tab in front", async () => {
    const LAKE = "gnis:lake" as ItemId;
    const BOX = [-122.5, 49.3, -122.3, 49.4] as const;
    const source = { ...makeFixtureSource(), lakeFacts: async () => FILE,
      itemForSection: async () => LAKE, waterFor: async () => ({ item: LAKE, name: "Test Lake", kind: "lake" }),
      water: async () => ({ item: LAKE, name: "Test Lake", kind: "lake", sections: [12 as unknown as SectionId] }), waterBox: async () => BOX };
    render(
      <GestureHandlerRootView>
        <Shell source={source as never} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME}
               status={STATUS} pairing={PAIRING} runTiming={FEED} />
      </GestureHandlerRootView>);
    await screen.findByTestId("map-fit");
    openInfo();                                  // the Info map, the browse map stays mounted under what opens
    await waitFor(() => expect(screen.getByRole("radiogroup", { name: "Facts on the map" })).toBeTruthy());
    await screen.findByTestId("facts-run-chart");      // the run timing is in: a tap on the Info map opens a card
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "tap the map" })); });
    await waitFor(() => {
      act(() => { for (const el of document.querySelectorAll("div")) for (const t of ["animationend", "webkitAnimationEnd"]) el.dispatchEvent(new Event(t, { bubbles: true })); });
      expect(screen.getByTestId("water-info")).toBeTruthy();
    }, { timeout: 4000 });
    fireEvent.click(await screen.findByTestId("info-more-toggle", undefined, { timeout: 4000 }));
    const show = await screen.findByTestId("info-show-on-map");
    expect(screen.getByTestId("map-fit").textContent).toBe("null");
    act(() => { fireEvent.click(show); });
    await waitFor(() => expect(JSON.parse(screen.getByTestId("map-fit").textContent!).bbox).toEqual(BOX));
    await waitFor(() => expect(modes()).toBe("quiet surveyed"));
    expect(screen.queryByTestId("water-info")).toBeNull();
  });
});
