/**
 * BACK, EVERYWHERE — through the app's own wiring: the real `Shell` with the real `systemBack.native.ts`, whose
 * `BackHandler` is replaced by a stand-in that behaves as Android's does (the last listener first; a press no listener
 * handles is Android's own — it leaves the app). One test per surface: what one hardware back does there, and that
 * the press says it was handled (true) everywhere but the Map tab's root (false: Android leaves the app).
 * The table these follow is app/BACK.md.
 *
 * The browser's back is the same back through `systemBack.web.ts` (jsdom's real History API) — the last block.
 *
 * The map renderer is replaced by buttons (no WebGL in jsdom): "tap the map" taps a section, "tap a point" a point,
 * "Layers" is the map's Layers button. Everything else is the app's, on the fixture.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { configure, act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId, WaterSource, SectionId } from "@app/data";
import { spotOf, type Spot } from "@app/data/spots";
import type { ReleaseLoader } from "@app/data/release";
import { openRegsFixture, openRegsFixtureWithLines, sectionNames } from "@app/data/release/node";
import { loadWaterGroup, openRegsStore } from "@app/data/regs";
import { partName, placeLine } from "@app/core";
import { HOME, type RegsStart, type Route, type SystemBack, type WaterFrame } from "@app/ui";

/** Android's BackHandler, as Android drives it: listeners newest first; a press none handles goes to Android. */
const android = vi.hoisted(() => {
  const listeners: (() => boolean | null | undefined)[] = [];
  const exits: number[] = [];
  return {
    listeners, exits,
    BackHandler: {
      addEventListener: (event: string, h: () => boolean | null | undefined) => {
        if (event !== "hardwareBackPress") throw new Error(`unexpected ${event}`);
        listeners.push(h);
        return { remove: () => { const i = listeners.indexOf(h); if (i >= 0) listeners.splice(i, 1); } };
      },
      exitApp: () => { exits.push(1); },
    },
  };
});
vi.mock("react-native", async (importOriginal) => ({
  ...(await importOriginal<object>()), BackHandler: android.BackHandler,
}));

const TAP = { sid: 0 };
vi.mock("../../../packages/ui-native/src/MapScreen", async () => {
  const { Pressable, Text, View } = await import("react-native");
  return {
    MapScreen: ({ onPressFeature, onMapPoint, onLayers }: {
      onPressFeature?: (l: string, id: number, lat?: number, lon?: number) => void;
      onMapPoint?: (lat: number, lon: number) => void; onLayers?: () => void;
    }) => (
      <View>
        <Pressable accessibilityRole="button" accessibilityLabel="tap the map"
                   onPress={() => { void onPressFeature?.("streams", TAP.sid, 49.1, -121.6); }}><Text>map</Text></Pressable>
        {onMapPoint && <Pressable accessibilityRole="button" accessibilityLabel="tap a point"
                                  onPress={() => onMapPoint(49.1, -121.6)}><Text>point</Text></Pressable>}
        {onLayers && <Pressable accessibilityRole="button" accessibilityLabel="Layers"
                                onPress={onLayers}><Text>Layers</Text></Pressable>}
      </View>
    ),
  };
});
vi.mock("../../../packages/ui-native/src/MiniMap", () => ({ MiniMap: () => null }));

const { Shell, LIGHT } = await import("@app/ui-native");
const { systemBack: nativeBack } = await import("./systemBack.native");
const { systemBack: webBack } = await import("./systemBack.web");

// (T2125) the words said to a screen reader stay in a hidden region some seconds: they are not on the screen this file reads
configure({ defaultIgnore: "script, style, [data-said]" });
afterEach(() => { cleanup(); android.exits.length = 0; });
beforeAll(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
  window.dispatchEvent(new Event("resize"));
});

const CHILLIWACK = "gnis:8634" as ItemId;
const VISIT = new Date(2026, 7, 30, 9).getTime();
const SPOT: Spot = spotOf({
  id: "s1", visitId: "s1", createdAt: VISIT, visitedAt: VISIT, updatedAt: 0, lat: 49.0974, lon: -121.9675, item: null,
  waterName: null, title: "Tamihi run", about: "", folder: null, rating: null, clarity: null, notes: "", photos: [],
  reading: null, weather: null, trace: null, panel: null,
});

/** One hardware back press, as Android delivers it: true = the app handled it; false = Android's (the app leaves). */
function hardwareBack(): boolean {
  let handled = false;
  act(() => {
    for (const h of [...android.listeners].reverse()) if (h()) { handled = true; return; }
    android.BackHandler.exitApp();
  });
  return handled;
}

async function mount(initialRoute: Route, system: SystemBack = nativeBack, loader: ReleaseLoader | null = null,
                     more: { source?: WaterSource; regsStart?: RegsStart; photos?: ComponentProps<typeof Shell>["photos"] } = {}) {
  const source = more.source ?? makeFixtureSource();
  const water = await source.water(CHILLIWACK);
  TAP.sid = water!.sections[1]!;
  render(
    <GestureHandlerRootView>
      <Shell source={source} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={initialRoute} systemBack={system}
             loader={loader} spots={[SPOT]} {...(more.photos ? { photos: more.photos } : {})} onSaveSpot={async () => {}} onDeleteSpot={async () => {}}
             regsStart={more.regsStart ?? null} />
    </GestureHandlerRootView>);
  await act(async () => {});
}

/**
 * (T58) The fixture source with Kootenay Lake's West Arm closure areas in it (the dev fixture holds two rivers; the regs
 * fixture release holds the lake), and one section the test answers by hand: `held.release()` lets its lookup finish.
 */
const KLWA: Record<string, string> = { "wbk:-21": "Kootenay Lake — Upper West Arm", "wbk:-22": "Kootenay Lake — Lower West Arm" };
// (T667) the two handles are the fixture release's own lake sections, found by name (never typed): the lake's Lower West
// Arm, and the Upper one standing in for "a section whose lookup the test holds"
async function lakeSids() {
  const names = sectionNames(openRegsFixtureWithLines());
  return { klwa: await names.lake("wbk:-22", 0) as SectionId, slow: await names.lake("wbk:-21", 0) as SectionId };
}
async function withLake() {
  const { klwa: KLWA_SID, slow: SLOW_SID } = await lakeSids();
  const base = makeFixtureSource();
  let release = () => {};
  const held = new Promise<void>((ok) => { release = ok; });
  const source: WaterSource = {
    ...base,
    itemForSection: async (s) => (s === KLWA_SID ? "wbk:-22" as ItemId
      : s === SLOW_SID ? (await held, JEPERSON) : base.itemForSection(s)),
    water: async (i) => (KLWA[i] ? { item: i, name: KLWA[i]!, kind: "lake", sections: [] } : base.water(i)),
  };
  return { source, klwa: KLWA_SID, slow: SLOW_SID, release: async () => { await act(async () => { release(); await held; }); } };
}

/**
 * Where the reader is, in one line: the selected tab (or "no bar"), the water's title and front view, the spot screen's
 * state, the capture's step, an open sheet and an open question.
 */
function where(): string {
  const parts: string[] = [];
  const bar = screen.queryByRole("tab", { name: "Spots" });   // only the bottom bar has a Spots tab (a water's view strip has Conditions too)
  const tab = bar ? ["Rules", "Conditions", "Facts", "Spots", "More"]
    .find((k) => screen.getByRole("tab", { name: k }).getAttribute("aria-selected") === "true") : null;
  const strip = screen.queryByRole("tablist", { name: "Views of this water" });
  if (strip) {
    const on = [...strip.querySelectorAll("[role=tab]")].find((t) => t.getAttribute("aria-selected") === "true");
    const name = ["Chilliwack River", "Jeperson Side Channel", "Vedder River", "Sumas River", ...Object.values(KLWA)]
      .find((n) => screen.queryAllByText(n).length > 0) ?? "?";
    parts.push(`water ${name} on ${on?.getAttribute("aria-label")}`);
  }
  if (screen.queryByLabelText("Edit spot") || screen.queryByLabelText("Cancel editing"))
    parts.push(screen.queryByLabelText("Cancel editing") ? "spot, editing" : "spot");
  // (T1315) the add page's three steps: 1 Where, 2 The spot, 3 This visit
  for (const [step, id] of [["1 Where", "add-mine"], ["1 Where", "add-pick"], ["2 The spot", "add-name"], ["3 This visit", "add-notes"]] as const)
    if (screen.queryByTestId(id) && !parts.includes(`adding: ${step}`)) parts.push(`adding: ${step}`);
  const sheet = openSheet();
  if (sheet !== null) parts.push(`${sheet} sheet`);
  if (screen.queryByLabelText("Back to all results")) parts.push("water near a town");
  if (screen.queryByLabelText("Close search")) parts.push("search");
  const page = menuPage();
  if (page) parts.push(`${page} page`);
  for (const q of ["Unsaved changes", "Confirm delete", "Discard this spot?", "Discard this visit?"])
    if (screen.queryByLabelText(q)) parts.push(`asking: ${q}`);
  parts.push(tab ? `tab ${tab}` : "no bar");
  return parts.join(" · ");
}
/**
 * The open sheet's title, or null. react-native-web's Modal keeps a closed sheet in the page until its slide-out
 * animation ends, which jsdom never runs: so the animation is ended here, and a sheet still drawn after that is open.
 * The title is the text beside the sheet's Done.
 */
function openSheet(): string | null {
  const done = screen.queryByRole("button", { name: "Done" });
  if (!done) return null;
  act(() => {
    for (let e: HTMLElement | null = done; e; e = e.parentElement)
      for (const type of ["animationend", "webkitAnimationEnd"]) e.dispatchEvent(new Event(type, { bubbles: true }));
  });
  const still = screen.queryByRole("button", { name: "Done" });
  return still ? still.previousElementSibling?.textContent ?? "?" : null;
}
/** The open menu page's title (a More page, a Modal: its slide-out ended here as `openSheet` does), or null. */
function menuPage(): string | null {
  const open = () => screen.queryAllByTestId(/^menu-page-/);
  act(() => {
    for (const p of open())
      for (let e: HTMLElement | null = p; e; e = e.parentElement)
        for (const type of ["animationend", "webkitAnimationEnd"]) e.dispatchEvent(new Event(type, { bubbles: true }));
  });
  const p = open()[0];
  return p ? p.querySelector("[role=heading]")?.textContent ?? "?" : null;
}
/** Press back `n` times, writing down what each press returned and where it left the reader. */
function backs(n: number): string[] {
  const out = [where()];
  for (let i = 0; i < n; i++) { const h = hardwareBack(); out.push(`${h ? "handled" : "ANDROID"} -> ${where()}`); }
  return out;
}
/** Press the ONE control by that label a reader can reach: (T717) the map kept under a water's page is hidden from
 *  readers and touch (aria-hidden, no pointer events) and is not it; two reachable ones still fail. */
const click = async (label: string) => {
  const shown = screen.queryAllByLabelText(label).filter((e) => !e.closest('[aria-hidden="true"]'));
  if (shown.length !== 1) throw new Error(`${shown.length} reachable controls labelled "${label}"`);
  await act(async () => { fireEvent.click(shown[0]!); });
};
// a 30 s ceiling, not waitFor's 1 s: CI's runner is several times slower than a laptop (T80 item 6), and 10 s ran out
// under the full parallel check (T402); it only waits longer
const until = async (f: () => boolean) => waitFor(() => expect(f()).toBe(true), { timeout: 30_000 });

/** A water's view strip (the bottom bar is hidden in water mode, so these tabs are the strip's). */
const view = async (name: string) => { await act(async () => { fireEvent.click(screen.getByRole("tab", { name })); }); };
const press = async (name: string) => { await act(async () => { fireEvent.click(screen.getByRole("button", { name })); }); };
/** (T498) a water opened over the map is built hidden and shown whole: its view strip is reachable once it is shown */
const paneShown = () => screen.queryByRole("tablist", { name: "Views of this water" }) !== null;
// (T1140, T1483) the part the map is on, by its NAME as the water's title says it ("From A to B"): the bar draws none now
const mapWhere = () => screen.queryByTestId("water-place")?.textContent ?? "no water map";
const onWaterMap = () => waitFor(() => expect(screen.getByTestId("water-map-regs")).toBeTruthy(), { timeout: 20_000 });
/** (T1483) a step that leaves for another water asks first: press it, then Go ("Downstream into Vedder River" asks "Go to Vedder River?") */
const pressLeave = async (step: string) => {
  await press(step);
  await press(`Go to ${step.slice(step.indexOf(" into ") + " into ".length)}`);
};
const JEPERSON = "gnis:11481" as ItemId;

/**
 * (Owner 2026-10-22 late) Moves inside ONE water, from the Map tab: tap the Chilliwack open (Regulations in front), then
 * Conditions, Map, ▲, ▲, ▼, Regulations, Map — each written down as where the reader is
 * (and the water map's part while it is in front), with `extra` (the browser's history entry) beside it.
 */
async function movesInsideChilliwack(extra: () => string = () => ""): Promise<string[]> {
  const out: string[] = [];
  const note = (s: string) => out.push(`${s}${extra()}`);
  await click("tap the map");
  await until(() => screen.queryAllByText("Chilliwack River").length > 0 && paneShown());
  note(where());
  await view("Conditions"); note(where());
  await view("Map"); await onWaterMap(); note(`${where()} · ${mapWhere()}`);
  // (T517) it opens on part 0, the mouth (river order): ▲ twice and ▼ once stay inside the water
  await press("Upstream"); note(`${where()} · ${mapWhere()}`);
  await press("Upstream"); note(`${where()} · ${mapWhere()}`);
  await press("Downstream"); note(`${where()} · ${mapWhere()}`);
  await view("Rules"); note(where());
  await view("Map"); await onWaterMap(); note(`${where()} · ${mapWhere()}`);
  return out;
}
// (T768) where the map says it is comes from each water's own group, never a typed part name: a new part end on
// the water moves no line here (the one content pin is conformance waterGroup.fixture.test.ts)
const FIXTURE_STORE = await openRegsStore(openRegsFixtureWithLines());
const CHW_GROUP = await loadWaterGroup(FIXTURE_STORE, "gnis:8634");
const VEDDER_GROUP = await loadWaterGroup(FIXTURE_STORE, "gnis:3062");
const CHW_AT = (i: number) => placeLine(partName(CHW_GROUP, i));
const VEDDER_TOP = placeLine(partName(VEDDER_GROUP, VEDDER_GROUP.parts.length - 1));
const MOVES_SEEN = [
  "tab Rules",
  "water Chilliwack River on Rules · no bar",
  "water Chilliwack River on Conditions · no bar",
  `water Chilliwack River on Map · no bar · ${CHW_AT(0)}`,
  `water Chilliwack River on Map · no bar · ${CHW_AT(1)}`,
  `water Chilliwack River on Map · no bar · ${CHW_AT(2)}`,
  `water Chilliwack River on Map · no bar · ${CHW_AT(1)}`,
  "water Chilliwack River on Rules · no bar",
  // the stepped part is the frame's: the map comes back on it
  `water Chilliwack River on Map · no bar · ${CHW_AT(1)}`,
];

/** Search "chilliwack river", frame its row, and open it from the row's action (the search result path). */
async function openFromSearch(): Promise<void> {
  act(() => { fireEvent.focus(screen.getByLabelText("Search waters and towns")); });
  fireEvent.change(screen.getByLabelText("Search waters and towns"), { target: { value: "chilliwack river" } });
  await until(() => screen.queryAllByRole("button", { name: /^Show Chilliwack River/ }).length > 0);
  await act(async () => { fireEvent.click(screen.getAllByRole("button", { name: /^Show Chilliwack River/ })[0]!); });
  await until(() => screen.queryAllByRole("button", { name: /^Open Chilliwack River/ }).length > 0);
  await act(async () => { fireEvent.click(screen.getAllByRole("button", { name: /^Open Chilliwack River/ })[0]!); });
  await until(() => screen.queryAllByText("Chilliwack River").length > 0 && !screen.queryByLabelText("Close search"));
}

/** The tributary chain: tap the Chilliwack open, its Map, then a tap there on the Jeperson Side Channel (another water). */
async function openTributary(): Promise<void> {
  TAP.sid = (await makeFixtureSource().water(CHILLIWACK))!.sections[1]!;
  await click("tap the map");
  await until(() => screen.queryAllByText("Chilliwack River").length > 0 && paneShown());
  await view("Map"); await onWaterMap();
  TAP.sid = (await makeFixtureSource().water(JEPERSON))!.sections[0]!;
  await click("tap the map");
  await until(() => screen.queryByText("Jeperson Side Channel") !== null && paneShown());
}

/**
 * (Owner 2026-10-22 late, "a river that changes its name is ONE system") Tap the Chilliwack open, its Map, ▼ ▼ to its
 * lowest part, then ▼ into the Vedder, ▲ into the Chilliwack, ▼ into the Vedder: each cross replaces the water on
 * screen. Written down as `movesInsideChilliwack` does, the map's part beside each.
 */
async function acrossChilliwackVedder(extra: () => string = () => ""): Promise<string[]> {
  const out: string[] = [];
  const note = (s: string) => out.push(`${s}${extra()}`);
  await click("tap the map");
  await until(() => screen.queryAllByText("Chilliwack River").length > 0 && paneShown());
  await view("Map"); await onWaterMap();
  // (T517) it opens on part 0, the mouth (river order): already the lowest part, where ▼ goes into the Vedder; the
  // Vedder is two parts (a salmon-cut run), and the Chilliwack meets its upper one
  note(`${where()} · ${mapWhere()}`);
  await pressLeave("Downstream into Vedder River");
  await until(() => mapWhere().startsWith(VEDDER_TOP)); note(`${where()} · ${mapWhere()}`);
  await pressLeave("Upstream into Chilliwack River");
  await until(() => mapWhere().startsWith(CHW_AT(0))); note(`${where()} · ${mapWhere()}`);
  await pressLeave("Downstream into Vedder River");
  await until(() => mapWhere().startsWith(VEDDER_TOP)); note(`${where()} · ${mapWhere()}`);
  return out;
}
/** (T517) the dev fixture source holds no Vedder: its title, so the screen says which water is in front (a one-part
 *  Vedder used to say it by its part's name, its water's; it is two parts now, each named by its ends) */
function withVedder(): WaterSource {
  const base = makeFixtureSource();
  return { ...base, water: async (i) => (i === "gnis:3062"
    ? { item: i, name: "Vedder River", kind: "river", sections: [] } : base.water(i)) };
}
const ACROSS_SEEN = [
  `water Chilliwack River on Map · no bar · ${CHW_AT(0)}`,
  `water Vedder River on Map · no bar · ${VEDDER_TOP}`,
  `water Chilliwack River on Map · no bar · ${CHW_AT(0)}`,
  `water Vedder River on Map · no bar · ${VEDDER_TOP}`,
];

describe("Android's back, surface by surface (BACK.md)", () => {
  it("the Map tab's root: not handled — Android leaves the app (no trap)", async () => {
    await mount(HOME);
    expect([...backs(1), `exits ${android.exits.length}`])
      .toEqual(["tab Rules", "ANDROID -> tab Rules", "exits 1"]);
  });

  it("another tab's root goes to the Map tab first, then Android leaves", async () => {
    const seen = [];
    for (const tab of ["conditions", "spots", "more"] as const) {
      await mount({ ...HOME, tab });
      seen.push(backs(2).join(" | "));
      cleanup();
    }
    expect(seen).toEqual([
      "tab Conditions | handled -> tab Rules | ANDROID -> tab Rules",
      "tab Spots | handled -> tab Rules | ANDROID -> tab Rules",
      "tab More | handled -> tab Rules | ANDROID -> tab Rules",
    ]);
  });

  it("the Layers sheet closes first; then the map is the root again", async () => {
    await mount(HOME);
    await click("Layers");
    expect(backs(2)).toEqual(["Layers sheet · tab Rules", "handled -> tab Rules", "ANDROID -> tab Rules"]);
  });

  it("the water screen, whichever view is in front, leaves for the map it was tapped on (no other view was seen)", async () => {
    const seen = [];
    for (const view of ["regs", "conditions", "map"] as const) {
      await mount({ mode: "water", from: { ...HOME, tab: view === "conditions" ? "conditions" : "map" },
                    stack: [{ item: CHILLIWACK, part: null, tapSid: null, at: null, view }] });
      await until(() => screen.queryAllByText("Chilliwack River").length > 0);
      seen.push(backs(1).join(" | "));
      cleanup();
    }
    expect(seen).toEqual([
      "water Chilliwack River on Rules · no bar | handled -> tab Rules",
      "water Chilliwack River on Conditions · no bar | handled -> tab Conditions",
      "water Chilliwack River on Map · no bar | handled -> tab Rules",
    ]);
  });

  it("(T2168, owner 2026-12-31) a list of parts the water was opened with takes no back, after a pick from it too; one the reader opened, " +
     "by its toggle or by the Rules page's line, closes first", async () => {
    const list = () => (screen.queryByTestId("water-map-parts-list") ? "list" : "no list");
    const frame: WaterFrame = { item: CHILLIWACK, part: 0, tapSid: null, at: null, view: "map" };
    const start = async (f: Partial<WaterFrame>) => {
      cleanup();
      await mount({ mode: "water", from: HOME, stack: [{ ...frame, ...f }] }, nativeBack, openRegsFixture());
      await onWaterMap();
    };
    const out: Record<string, string[]> = {};
    const walk = (name: string, n: number) => {
      out[name] = [list()];
      for (let i = 0; i < n; i++) { hardwareBack(); out[name]!.push(`${where()} · ${list()}`); }
    };
    const toggle = () => act(async () => { fireEvent.click(screen.getByTestId("water-map-parts-toggle")); });
    await start({ parts: true }); walk("given", 1);
    await start({ parts: true }); await press("Upstream"); walk("given, then a step", 1);
    await start({ parts: true }); await toggle(); await toggle(); walk("closed and opened", 2);
    await start({}); await toggle(); walk("opened", 2);
    await start({ parts: "asked", last: "regs" }); walk("asked on Rules", 3);
    const map = "water Chilliwack River on Map · no bar · no list", rules = "water Chilliwack River on Rules · no bar · no list", tab = "tab Rules · no list";
    expect(out).toEqual({ given: ["list", tab], "given, then a step": ["list", tab], "closed and opened": ["list", map, tab],
                          opened: ["list", map, tab], "asked on Rules": ["list", map, rules, tab] });
  }, 60_000);

  it("the Regulations page's day sheet closes first; then the water leaves for the map", async () => {
    await mount({ mode: "water", from: HOME,
                  stack: [{ item: CHILLIWACK, part: null, tapSid: null, at: null, view: "regs" }] },
                nativeBack, openRegsFixture());
    await until(() => screen.queryByTestId("regs-date") !== null);
    await act(async () => { fireEvent.click(screen.getByTestId("regs-date")); });
    expect(backs(2)).toEqual([
      "water Chilliwack River on Rules · Which day? sheet · no bar",
      "handled -> water Chilliwack River on Rules · no bar",
      "handled -> tab Rules",
    ]);
  }, 60_000);

  it("a water flowed into returns to the water it came from, then to the map", async () => {
    const frame = { part: null, tapSid: null, at: null, view: "regs" as const };
    await mount({ mode: "water", from: HOME, stack: [{ ...frame, item: "gnis:11481" as ItemId },
                                                       { ...frame, item: CHILLIWACK }] });
    await until(() => screen.queryAllByText("Chilliwack River").length > 0);
    const first = where();
    const h = hardwareBack();
    await until(() => screen.queryByText("Jeperson Side Channel") !== null);
    expect([first, `${h ? "handled" : "ANDROID"} -> ${where()}`, `${hardwareBack() ? "handled" : "ANDROID"} -> ${where()}`])
      .toEqual([
        "water Chilliwack River on Rules · no bar",
        "handled -> water Jeperson Side Channel on Rules · no bar",
        "handled -> tab Rules",
      ]);
  });

  it("(T2168) N moves inside one water — its views, ▲ / ▼ along its parts — then back is the view before the last, the next " +
     "is the map it was opened from, and the next is Android's", async () => {
    await mount(HOME, nativeBack, openRegsFixture());
    const seen = [where(), ...(await movesInsideChilliwack())];
    expect([...seen, ...backs(3).slice(1)]).toEqual([...MOVES_SEEN, "handled -> water Chilliwack River on Rules · no bar",
                                                       "handled -> tab Rules", "ANDROID -> tab Rules"]);
  }, 60_000);

  it("(owner 2026-10-22 late) one system: ▼ / ▲ across the Chilliwack ↔ Vedder name change replaces the water, so " +
     "back is the Rules it was opened on (T2168), the next the map it was opened from, and the next is Android's", async () => {
    await mount(HOME, nativeBack, openRegsFixture(), { source: withVedder() });
    const seen = await acrossChilliwackVedder();
    expect([...seen, ...backs(3).slice(1)]).toEqual([...ACROSS_SEEN, "handled -> water Vedder River on Rules · no bar",
                                                        "handled -> tab Rules", "ANDROID -> tab Rules"]);
  }, 60_000);

  it("(T2168) the owner's case: a water's Rules, its Map, back is the Rules again; the page's own ‹ leaves the water from the Map in one tap", async () => {
    const onMap = async () => {
      await mount(HOME, nativeBack, openRegsFixture());
      await click("tap the map");
      await until(() => screen.queryAllByText("Chilliwack River").length > 0 && paneShown());
      await view("Map"); await onWaterMap();
    };
    await onMap();
    const phone = backs(3);
    cleanup();
    await onMap();
    await click("Back");
    expect({ phone, arrow: where() }).toEqual({
      phone: ["water Chilliwack River on Map · no bar", "handled -> water Chilliwack River on Rules · no bar",
              "handled -> tab Rules", "ANDROID -> tab Rules"],
      arrow: "tab Rules" });
  }, 60_000);

  it("(owner 2026-10-22 late) a tributary chain A -> B: back is A, back is the map; × from B is the map at once", async () => {
    await mount(HOME, nativeBack, openRegsFixture());
    await openTributary();
    const chain = [where()];
    const h = hardwareBack();
    await until(() => screen.queryAllByText("Chilliwack River").length > 0);   // its map reads the release again
    chain.push(`${h ? "handled" : "ANDROID"} -> ${where()}`, ...backs(1).slice(1));
    cleanup();
    await mount(HOME, nativeBack, openRegsFixture());
    await openTributary();
    const before = where();
    await click("Close, back to Rules");
    expect({ chain, close: [before, where(), ...backs(1).slice(1)] }).toEqual({
      chain: ["water Jeperson Side Channel on Rules · no bar",
              "handled -> water Chilliwack River on Map · no bar", "handled -> tab Rules"],
      close: ["water Jeperson Side Channel on Rules · no bar", "tab Rules", "ANDROID -> tab Rules"],
    });
  }, 60_000);

  it("(T58) a split lake is held once: from a river opened over Kootenay Lake's Upper West Arm, a tap on its Lower West Arm " +
     "goes back to the lake (not a second frame), so ONE back is the map", async () => {
    const lake = await withLake();
    const frame = { part: null, tapSid: null, at: null };
    await mount({ mode: "water", from: HOME, stack: [{ ...frame, item: "wbk:-21" as ItemId, view: "regs" },
                                                     { ...frame, item: CHILLIWACK, view: "map" }] },
                nativeBack, openRegsFixture(), { source: lake.source });
    await onWaterMap();
    const seen = [where()];
    TAP.sid = lake.klwa;
    await click("tap the map");
    await until(() => screen.queryByText(KLWA["wbk:-22"]!) !== null && paneShown());
    expect([...seen, ...backs(2)]).toEqual([
      "water Chilliwack River on Map · no bar",
      "water Kootenay Lake — Lower West Arm on Rules · no bar", "handled -> tab Rules", "ANDROID -> tab Rules"]);
  }, 60_000);

  it("(T58) a slow tap on a water's map: back pressed before its lookup finishes — the late answer opens nothing", async () => {
    const lake = await withLake();
    await mount({ mode: "water", from: HOME, stack: [{ item: CHILLIWACK, part: null, tapSid: null, at: null, view: "map" }] },
                nativeBack, openRegsFixture(), { source: lake.source });
    await onWaterMap();
    TAP.sid = lake.slow;
    await click("tap the map");
    const seen = backs(1);
    await lake.release();
    seen.push(`answered -> ${where()}`);
    expect(seen).toEqual(["water Chilliwack River on Map · no bar", "handled -> tab Rules", "answered -> tab Rules"]);
  }, 60_000);

  it("(T58 review, T1483) \"Flows into\" goes through the opener: Go opens the receiving water once its areas are read, and " +
     "back pressed before they are read wins (the water opens nothing late)", async () => {
    const vedder = { mode: "water", from: HOME,
                     // the Vedder's mouth part (part 0), where it flows into the Sumas River (the step's own words: "Flows into Sumas River")
                     stack: [{ item: "gnis:3062" as ItemId, part: 0, tapSid: null, at: null, view: "map" }] } as const;
    // the dev fixture source holds neither river: their titles, so the page says which water is in front ((T2096) a water the
    // source does not have opens no Map)
    const base = makeFixtureSource();
    const names: Record<string, string> = { "gnis:3062": "Vedder River", "gnis:26216": "Sumas River" };
    const source: WaterSource = { ...base, water: async (i) => (names[i]
      ? { item: i, name: names[i]!, kind: "river", sections: [] } : base.water(i)) };
    await mount(vedder, nativeBack, openRegsFixture(), { source });
    await onWaterMap(); await until(() => screen.queryByRole("button", { name: "Flows into Sumas River" }) !== null);
    // the press asks first: nothing has opened until Go
    await press("Flows into Sumas River");
    const asked = [where(), screen.queryByRole("dialog", { name: "Go to Sumas River?" }) !== null];
    await press("Go to Sumas River");
    // (T1023) the receiving water opens on its MAP, not its Regulations: the step was pressed on a map
    await waitFor(() => expect(where()).toBe("water Sumas River on Map · no bar"), { timeout: 20_000 });
    const opened = [...asked, where()];
    hardwareBack();
    await until(() => screen.queryAllByText("Vedder River").length > 0);
    opened.push(`back -> ${where()}`);
    cleanup();
    await mount(vedder, nativeBack, openRegsFixture(), { source });
    await onWaterMap(); await until(() => screen.queryByRole("button", { name: "Flows into Sumas River" }) !== null);
    await press("Flows into Sumas River");
    // Go and back with no read between: back lands before the receiving water's areas are read (the sheet is shut by Go, so
    // back is the route's, not the sheet's)
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Go to Sumas River" })); });
    act(() => { for (const h of [...android.listeners].reverse()) if (h()) return; });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect([...opened, `pressed then back -> ${where()}`]).toEqual([
      "water Vedder River on Map · Go to Sumas River? sheet · no bar", true, "water Sumas River on Map · no bar",
      "back -> water Vedder River on Map · no bar", "pressed then back -> tab Rules"]);
  }, 60_000);

  it("(owner 2026-10-22 late) a water opened from a search RESULT: back is the map, search closed; then Android's", async () => {
    await mount(HOME);
    act(() => { fireEvent.focus(screen.getByLabelText("Search waters and towns")); });
    const searching = where();
    await openFromSearch();
    expect([searching, ...backs(2)]).toEqual([
      // T203: a search result lands on Map (owner decision)
      "search · tab Rules", "water Chilliwack River on Map · no bar", "handled -> tab Rules", "ANDROID -> tab Rules"]);
  });

  it("(T48, T730) search over the Conditions map: back from a town's list closes search (owner 2026-11-16: one back " +
     "returns to the map), then the tab goes to the Map tab, then Android leaves", async () => {
    await mount({ ...HOME, tab: "conditions" });
    act(() => { fireEvent.focus(screen.getByLabelText("Search waters and towns")); });
    fireEvent.change(screen.getByLabelText("Search waters and towns"), { target: { value: "chilliwack" } });
    await until(() => screen.queryByLabelText("Show Chilliwack on the map") !== null);
    await click("Show Chilliwack on the map");
    await until(() => screen.queryByLabelText("Back to all results") !== null);
    // (T730) it used to step to all results first; the on-screen "← All results" row still does (Search.shell.test.tsx)
    expect(backs(3)).toEqual(["water near a town · search · tab Conditions", "handled -> tab Conditions",
                              "handled -> tab Rules", "ANDROID -> tab Rules"]);
  });

  it("(T48) a More page closes first, then the More tab goes to the Map tab", async () => {
    await mount({ ...HOME, tab: "more" });
    await click("About");
    expect(backs(3)).toEqual(["About page · tab More", "handled -> tab More", "handled -> tab Rules", "ANDROID -> tab Rules"]);
  });

  // (T897, owner 2026-11-19: "should just be back") the ‹ reads plain "Back", and still returns to the tab it came from
  it("(owner 2026-10-22) More opened from Conditions: its ‹ and the system back return to Conditions, then the Map tab",
     async () => {
    await mount({ ...HOME, tab: "more", prev: "conditions" });
    expect(screen.getByLabelText("Back")).toBeTruthy();
    expect(screen.queryByLabelText("Back to Conditions")).toBeNull();
    expect(backs(3)).toEqual(["tab More", "handled -> tab Conditions", "handled -> tab Rules", "ANDROID -> tab Rules"]);
    cleanup();
    await mount({ ...HOME, tab: "more", prev: "conditions" });
    await click("Back");
    expect(backs(2)).toEqual(["tab Conditions", "handled -> tab Rules", "ANDROID -> tab Rules"]);
  });

  it("a spot (opened over the map it was picked on): back returns to that map, then Android leaves", async () => {
    await mount({ ...HOME, spot: "s1" });
    expect(backs(2)).toEqual(["spot · tab Rules", "handled -> tab Rules", "ANDROID -> tab Rules"]);
  });

  it("a spot being edited, nothing changed: back ends the edit and stays on the spot", async () => {
    await mount({ ...HOME, spot: "s1" });
    await click("Edit spot");
    expect(backs(2)).toEqual(["spot, editing · tab Rules", "handled -> spot · tab Rules", "handled -> tab Rules"]);
  });

  it("a spot being edited with changes: back ASKS (nothing dropped); back again keeps editing", async () => {
    await mount({ ...HOME, spot: "s1" });
    await click("Edit spot");
    fireEvent.change(screen.getByPlaceholderText("Name this spot"), { target: { value: "Tamihi run, low" } });
    const out = backs(2);
    expect([...out, (screen.getByPlaceholderText("Name this spot") as HTMLInputElement).value]).toEqual([
      "spot, editing · tab Rules",
      "handled -> spot, editing · asking: Unsaved changes · tab Rules",
      "handled -> spot, editing · tab Rules",
      "Tamihi run, low",
    ]);
  });

  it("a delete being asked: back answers 'keep it' — nothing is deleted", async () => {
    const onDelete = vi.fn(async () => {});
    const source = makeFixtureSource();
    render(
      <GestureHandlerRootView>
        <Shell source={source} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={{ ...HOME, spot: "s1" }}
               systemBack={nativeBack} spots={[SPOT]} onSaveSpot={async () => {}} onDeleteSpot={onDelete} />
      </GestureHandlerRootView>);
    await click("More about this spot");
    await click("Delete spot. With its 1 visit and photos");
    expect([...backs(1), `deleted ${onDelete.mock.calls.length}`])
      .toEqual(["spot · asking: Confirm delete · tab Rules", "handled -> spot · tab Rules", "deleted 0"]);
  });

  it("adding a spot: each back is one step back, the first step's back leaves", async () => {
    // a long press: the pin is down and the water near it is tapped (the map), then step 2, then step 3
    await mount({ ...HOME, adding: { at: { lat: 49.1, lon: -121.6 }, visitOf: null } });
    await click("tap the map");
    await until(() => screen.queryAllByText("Water picked: Chilliwack River").length > 0);
    await click("Next");
    await click("Next");
    expect(backs(4)).toEqual([
      "adding: 3 This visit · no bar",
      "handled -> adding: 2 The spot · no bar",
      "handled -> adding: 1 Where · no bar",
      "handled -> tab Rules",
      "ANDROID -> tab Rules",
    ]);
  });

  it("adding a spot with notes typed: back never drops them unasked, going back and forward keeps them, and leaving asks", async () => {
    await mount({ ...HOME, adding: { at: { lat: 49.1, lon: -121.6 }, visitOf: null } });
    await click("tap the map");
    await until(() => screen.queryAllByText("Water picked: Chilliwack River").length > 0);
    await click("Next");
    await click("Next");
    fireEvent.change(screen.getByTestId("add-notes"), { target: { value: "fish holding below the riffle" } });
    // back to step 2 and forward again: what was typed is still there
    expect(backs(1)).toEqual(["adding: 3 This visit · no bar", "handled -> adding: 2 The spot · no bar"]);
    await click("Next");
    expect(screen.queryByDisplayValue("fish holding below the riffle")).not.toBeNull();
    // all the way back: step 1 holds notes, so leaving asks; back again keeps adding
    expect(backs(3)).toEqual([
      "adding: 3 This visit · no bar",
      "handled -> adding: 2 The spot · no bar",
      "handled -> adding: 1 Where · no bar",
      "handled -> adding: 1 Where · asking: Discard this spot? · no bar",
    ]);
    expect(backs(1)).toEqual(["adding: 1 Where · asking: Discard this spot? · no bar", "handled -> adding: 1 Where · no bar"]);
  });

  it("a visit from a spot's page opens at step 3, and back is that page again", async () => {
    // the route `addSpot` with `visitOf` keeps the spot under the page (T1317: SpotHost's onAddVisit sends it)
    await mount({ ...HOME, spot: "s1", adding: { at: null, visitOf: "s1" } });
    expect(where()).toBe("adding: 3 This visit · no bar");
    expect(backs(1)).toEqual(["adding: 3 This visit · no bar", "handled -> spot · tab Rules"]);
  });

  it("(T2099) the pin on a water's page: its map with that water picked; back and Cancel are the water's page again, as it was", async () => {
    await mount({ mode: "water", from: { ...HOME, tab: "conditions" }, stack: [{ item: CHILLIWACK, part: 0, tapSid: null, at: null, view: "map" }] },
                nativeBack, openRegsFixture());
    for (const leave of [() => { hardwareBack(); }, () => click("Cancel")]) {
      await click("Save a spot here");
      await until(() => screen.queryAllByText("Water picked: Chilliwack River").length > 0);
      expect(screen.queryByText("Tap the exact place")).not.toBeNull();
      await click("tap a point");
      await leave();
      await until(() => screen.queryByLabelText("Save a spot here") !== null);
      expect(where()).toBe("water Chilliwack River on Map · no bar");
    }
    expect(backs(1)).toEqual(["water Chilliwack River on Map · no bar", "handled -> tab Conditions"]);
  }, 60_000);

  /** the phone's photos: what is on it, by file */
  const phone = () => {
    const files = new Set<string>();
    return { files, photos: { sources: ["library" as const], pick: async () => [{ uri: "file:///a.jpg" }],
      store: { add: async (id: string) => { files.add(`photos/${id}-1.jpg`); return `photos/${id}-1.jpg`; }, remove: async (r: string) => { files.delete(r); }, uri: async () => null } } };
  };

  // MUTATION: Discard calls the one back -> the page's own layer takes it, and the page stays with its photo gone
  it("(T2097) a visit: the question keeps the photo, and Discard leaves at once for the spot it came from, the photo gone", async () => {
    const p = phone();
    await mount({ ...HOME, tab: "spots", spot: "s1", adding: { at: null, visitOf: "s1" } }, nativeBack, null, p);
    await click("Add from photos");
    fireEvent.change(screen.getByTestId("add-notes"), { target: { value: "one coho" } });
    expect(backs(2)).toEqual(["adding: 3 This visit · no bar", "handled -> adding: 3 This visit · asking: Discard this visit? · no bar", "handled -> adding: 3 This visit · no bar"]);
    hardwareBack();
    expect(p.files.size).toBe(1);
    await click("Discard");
    expect([where(), [...p.files]]).toEqual(["spot · tab Spots", []]);
  });

  it("(T2097) a new spot: Discard on step 1 leaves at once for the tab it came from, the photo gone", async () => {
    const p = phone();
    await mount({ ...HOME, tab: "spots", adding: { at: { lat: 49.1, lon: -121.6 }, visitOf: null } }, nativeBack, null, p);
    await click("tap the map");
    await until(() => screen.queryAllByText("Water picked: Chilliwack River").length > 0);
    await click("Next");
    await click("Next");
    await click("Add from photos");
    for (let i = 0; i < 3; i++) hardwareBack();
    expect([where(), p.files.size]).toEqual(["adding: 1 Where · asking: Discard this spot? · no bar", 1]);
    await click("Discard");
    expect([where(), [...p.files]]).toEqual(["tab Spots", []]);
  });
});

describe("the browser's back (systemBack.web: the History API) does the same", () => {
  /**
   * THE POPSTATE AN ACTION CAUSES, awaited — not a fixed sleep (T80 7). jsdom delivers a history step's popstate on a
   * later task, as browsers do; the old 30 ms sleep lost that race under load (the browser-back step flaked when the
   * machine was busy). Armed before the action, so an event delivered at once is not missed; the 2 s ceiling only bounds
   * a walk whose action steps no history (the assertion then says what happened).
   */
  const popstateAfter = async (action: () => unknown): Promise<void> => {
    let off = () => {};
    const landed = new Promise<void>((res) => {
      const t = setTimeout(() => { off(); res(); }, 2000);
      const h = () => { clearTimeout(t); off(); res(); };
      off = () => window.removeEventListener("popstate", h);
      window.addEventListener("popstate", h);
    });
    await action();
    await act(async () => { await landed; await new Promise((r) => setTimeout(r, 0)); });
  };
  /** The browser's back button: a real `history.back()`, and its popstate let land. */
  const browserBack = () => popstateAfter(() => { window.history.back(); });

  it("Layers sheet, then a water, then a tab: one entry each, closed innermost first", async () => {
    await mount({ ...HOME, tab: "spots" }, webBack);
    const seen = [where()];
    // leaving a tab's root steps the history back; jsdom delivers that popstate later, as a browser does — let it land
    // before the next press (a person is never faster than a few milliseconds)
    await popstateAfter(() => click("Rules")); seen.push(where());
    await click("Layers"); seen.push(where());
    await browserBack(); seen.push(where());
    await click("tap the map");
    await until(() => screen.queryAllByText("Chilliwack River").length > 0 && paneShown());
    seen.push(where());
    await browserBack(); seen.push(where());
    await click("Spots"); seen.push(where());
    await browserBack(); seen.push(where());
    expect(seen).toEqual([
      "tab Spots", "tab Rules", "Layers sheet · tab Rules", "tab Rules",
      "water Chilliwack River on Rules · no bar", "tab Rules",
      "tab Spots", "tab Rules",
    ]);
  });

  it("(owner 2026-10-22 late) the same walks: moves inside a water hold ONE entry more, the view before (T2168), and the next browser back leaves it; " +
     "A -> B is two entries, back A, back the map; × drops every water's entries at once", async () => {
    const entry = () => {
      const s: unknown = window.history.state;
      const v = s && typeof s === "object" ? (s as Record<string, unknown>)["canifishthis.back"] : undefined;
      return ` [entry ${typeof v === "number" ? v : 0}]`;
    };
    await mount(HOME, webBack, openRegsFixture());
    const moves = [`${where()}${entry()}`, ...(await movesInsideChilliwack(entry))];
    await browserBack(); moves.push(`${where()}${entry()}`);
    await browserBack(); moves.push(`${where()}${entry()}`);

    await openTributary(); const chain = [`${where()}${entry()}`];
    await browserBack();
    await until(() => screen.queryAllByText("Chilliwack River").length > 0); chain.push(`${where()}${entry()}`);
    await browserBack(); chain.push(`${where()}${entry()}`);

    await openTributary(); const close = [`${where()}${entry()}`];
    await popstateAfter(() => click("Close, back to Rules")); close.push(`${where()}${entry()}`);
    const e = (n: number) => ` [entry ${n}]`;
    expect({ moves, chain, close }).toEqual({
      moves: [...MOVES_SEEN.map((s, i) => `${s}${e(Math.min(i, 2))}`), `water Chilliwack River on Rules · no bar${e(1)}`, `tab Rules${e(0)}`],
      chain: [`water Jeperson Side Channel on Rules · no bar${e(2)}`, `water Chilliwack River on Map · no bar${e(1)}`,
              `tab Rules${e(0)}`],
      close: [`water Jeperson Side Channel on Rules · no bar${e(2)}`, `tab Rules${e(0)}`],
    });
  }, 60_000);

  it("(owner 2026-10-22 late) one system: the Chilliwack ↔ Vedder crossings hold no entry of their own; back is the Rules opened on (T2168), then the map", async () => {
    const entry = () => {
      const s: unknown = window.history.state;
      const v = s && typeof s === "object" ? (s as Record<string, unknown>)["canifishthis.back"] : undefined;
      return ` [entry ${typeof v === "number" ? v : 0}]`;
    };
    await mount(HOME, webBack, openRegsFixture(), { source: withVedder() });
    const seen = await acrossChilliwackVedder(entry);
    await browserBack(); seen.push(`${where()}${entry()}`);
    await browserBack(); seen.push(`${where()}${entry()}`);
    expect(seen).toEqual([...ACROSS_SEEN.map((s) => `${s} [entry 2]`), "water Vedder River on Rules · no bar [entry 1]", "tab Rules [entry 0]"]);
  }, 60_000);

  it("(owner 2026-10-22 late) a water opened from a search result holds the SAME one entry search held (no orphan " +
     "entry for the closed search): one browser back is the map, search closed; × the same", async () => {
    const entry = () => {
      const s: unknown = window.history.state;
      const v = s && typeof s === "object" ? (s as Record<string, unknown>)["canifishthis.back"] : undefined;
      return ` [entry ${typeof v === "number" ? v : 0}]`;
    };
    const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    const walk = async (leave: () => Promise<unknown>) => {
      await mount(HOME, webBack);
      const out = [`${where()}${entry()}`];
      act(() => { fireEvent.focus(screen.getByLabelText("Search waters and towns")); });
      await settle(); out.push(`${where()}${entry()}`);
      await openFromSearch(); await settle(); out.push(`${where()}${entry()}`);
      await popstateAfter(leave); out.push(`${where()}${entry()}`);
      cleanup();
      return out;
    };
    const viaBack = await walk(async () => { window.history.back(); });
    const viaClose = await walk(() => click("Close, back to Rules"));
    const seen = ["tab Rules [entry 0]", "search · tab Rules [entry 1]",
                  "water Chilliwack River on Map · no bar [entry 1]", "tab Rules [entry 0]"];
    expect({ viaBack, viaClose }).toEqual({ viaBack: seen, viaClose: seen });
  }, 60_000);
});
