/**
 * THE CONDITIONS MAP AND ITS LAYERS MENU, THROUGH THE REAL SHELL (T2192: one map of flow, now or on a day; before it Flow, Level, Temp and Change were
 * four maps).
 *
 *   - its sheet opens on the ground, what is on every map, then that map's own switches (gauges, flow arrows, water temperature); nothing of the
 *     Rules tab's (Colour the water by);
 *   - the map asks for FLOW whatever the panel's chart is on: a chart's Level is the chart's alone;
 *   - the water temperature is a switch: the map's look (modes, groups, hidden and shown layers, ground) is handed unchanged;
 *   - the dots follow the rivers' day.
 *
 * The map renderer is replaced by a line saying what the Shell handed it (no WebGL in jsdom); the engine's standing channel and the gauge roster are
 * the app's own hooks, observed (the quantity each was asked for). The panel is a line saying which quantity its chart was handed, with a button that
 * picks another the way its own control does.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import { HOME, type BrowseTab, type Horizon } from "@app/ui";
import { LIGHT } from "./theme";
/** (T405) the water's ‹: "Back" inside a water, "Back to <where it goes>" for the first one (`waterBackName`) */
const BACK = /^Back( to .+)?$/;

/** What the engine's standing channel and the gauge roster were last asked for. */
const asked: { standing: string | null; gauges: string | null } = { standing: null, gauges: null };
/** The horizon each was last asked at (T126: the dots follow the rivers' horizon). */
const horizonAsked: { standing: unknown; gauges: unknown } = { standing: null, gauges: null };
vi.mock("@app/ui", async (importOriginal) => {
  const real = await importOriginal<typeof import("@app/ui")>();
  return {
    ...real,
    useConditionsColour: (i: Parameters<typeof real.useConditionsColour>[0]) => {
      asked.standing = i.onConditions ? i.quantity : "off";
      horizonAsked.standing = i.horizon;
      return real.useConditionsColour(i);
    },
    useGaugeGeoJSON: (...a: Parameters<typeof real.useGaugeGeoJSON>) => {
      asked.gauges = a[2] ? a[3] ?? "flow" : "off";
      horizonAsked.gauges = a[4] ?? 0;
      return real.useGaugeGeoJSON(...a);
    },
  };
});

/** Each `modes` object the map has been handed, numbered: the same number is the same object (no look pass). */
const modesSeen = new Map<object, number>();
const TAP = { sid: 0 };
type Stub = { onLayers?: () => void; modes?: object; groups?: Record<string, boolean>;
              hide?: readonly string[]; show?: readonly string[]; basemap?: string;
              onPressFeature?: (l: string, id: number, lat?: number, lon?: number) => void;
              };
vi.mock("./MapScreen", () => ({
  MapScreen: (p: Stub) => {
    if (p.modes && !modesSeen.has(p.modes)) modesSeen.set(p.modes, modesSeen.size + 1);
    return (
      <View>
        {p.onLayers && <Pressable accessibilityRole="button" accessibilityLabel="Choose layers"
                                  onPress={p.onLayers}><Text>layers</Text></Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="tap the map"
                   onPress={() => { void p.onPressFeature?.("streams", TAP.sid, 49.1, -121.6); }}><Text>tap</Text></Pressable>
        <Text testID="map-look">{`modes #${p.modes ? modesSeen.get(p.modes) : "none"}`
          + ` · groups ${JSON.stringify(p.groups ?? null)} · hide ${(p.hide ?? []).join(",") || "-"}`
          + ` · show ${(p.show ?? []).join(",") || "-"} · ground ${p.basemap}`}</Text>
      </View>);
  },
}));
// the panel is not under test: which quantity its chart was handed, and its own quantity control, as a button
vi.mock("./ConditionsPanel", async (importOriginal) => {
  const real = await importOriginal<typeof import("./ConditionsPanel")>();
  const { Pressable, Text, View } = await import("react-native");
  return { ...real, ConditionsPanel: ({ parameter, onParameter }: { parameter?: string;
                                                                    onParameter?: (p: "discharge" | "level") => void }) =>
    <View>
      <Text testID="chart">{`chart ${parameter ?? "its own"}`}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="chart Flow"
                 onPress={() => onParameter?.("discharge")}><Text>Flow</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="chart Level"
                 onPress={() => onParameter?.("level")}><Text>Level</Text></Pressable>
    </View> };
});
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
const { Shell } = await import("./Shell");

afterEach(() => {
  cleanup(); modesSeen.clear(); asked.standing = null; asked.gauges = null;
  horizonAsked.standing = null; horizonAsked.gauges = null;
});
beforeAll(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
});

async function mount(tab: BrowseTab, initialHorizon?: Horizon) {
  const source = makeFixtureSource();
  TAP.sid = (await source.water("gnis:8634" as ItemId))!.sections[1]!;
  render(
    <GestureHandlerRootView>
      <Shell source={source} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={{ ...HOME, tab }} initialHorizon={initialHorizon} />
    </GestureHandlerRootView>);
}
const press = (name: string) => act(() => { fireEvent.click(screen.getByLabelText(name)); });
const flip = (name: string) => act(() => { fireEvent.click(screen.getByRole("switch", { name })); });
/** The sheet's headings, its radios (chosen *) and switches (on +), whole. */
const sheet = () => [
  screen.getAllByRole("heading").map((h) => h.textContent).filter((h) => h !== "Layers").join(" · "),
  // the sheet's radios only, not the card's days
  screen.getAllByRole("radio").filter((r) => !r.closest('[data-testid="conditions-days"]')).map((r) => `${r.getAttribute("aria-label")}${r.getAttribute("aria-checked") === "true" ? "*" : ""}`).join(" "),
  screen.queryAllByRole("switch")
    .map((r) => `${r.getAttribute("aria-label")}${r.getAttribute("aria-checked") === "true" ? "+" : ""}`).join(" "),
].join(" | ");
const map = () => screen.getByTestId("map-look").textContent;

const CONDITIONS_GROUPS = '{"ownership":false,"obstacles":false,"river_places":true,"depth":false}';

const LOOK = `hide mu,mu__edge,mu__label,region,region__edge,region-band,region-names`;
const SHEET = "Map · On the map · This tab | Map* Satellite | Spots+ Private land Fish obstacles River place names+ ";

describe("the Conditions map's Layers", () => {
  it("the sheet is Map · On the map · This tab, its temperature switch off; the map asks for flow", async () => {
    await mount("conditions");
    press("Choose layers");
    expect([sheet(), asked, map()]).toEqual([
      `${SHEET}Gauges+ Water temperature Flow arrows+`,
      { standing: "discharge", gauges: "flow" },
      `modes #1 · groups ${CONDITIONS_GROUPS} · ${LOOK} · show stream__arrows · ground map`,
    ]);
  });

  it("WATER TEMPERATURE: its switch changes neither what is asked nor the look (the labels are laid over it)", async () => {
    await mount("conditions");
    press("Choose layers");
    const before = map();
    flip("Water temperature");
    expect([sheet(), asked, map()]).toEqual([`${SHEET}Gauges+ Water temperature+ Flow arrows+`, { standing: "discharge", gauges: "flow" }, before]);
  });

  it("gauges off stops the roster, arrows off leaves the view's own layer undrawn", async () => {
    await mount("conditions");
    press("Choose layers");
    flip("Gauges");
    flip("Flow arrows");
    expect([sheet(), asked.gauges, map()]).toEqual([
      `${SHEET}Gauges Water temperature Flow arrows`, "off",
      `modes #1 · groups ${CONDITIONS_GROUPS} · ${LOOK} · show - · ground map`,
    ]);
  });

  it("THE SHEET IS SHARED (T1302): the Rules tab lists the same rows, and its private land reaches the Conditions map too", async () => {
    await mount("map");
    press("Choose layers");
    const mapSheet = sheet();
    flip("Private land");
    const mapLook = map();
    act(() => { fireEvent.click(screen.getByRole("tab", { name: "Conditions" })); });
    const condLook = map();
    act(() => { fireEvent.click(screen.getByRole("tab", { name: "Rules" })); });
    expect([mapSheet, mapLook, condLook, map()]).toEqual([
      "Map · On the map | Map* Satellite | Spots+ Private land Fish obstacles River place names+",
      'modes #1 · groups {"ownership":true,"obstacles":false,"river_places":true,"depth":false} · hide - · show - · ground map',
      // (the fixture is no proven pair, so both tabs' modes are plain: the same object; T1302: the private land is every tab's)
      `modes #1 · groups {"ownership":true,"obstacles":false,"river_places":true,"depth":false} · ${LOOK} · show stream__arrows · ground map`,
      'modes #1 · groups {"ownership":true,"obstacles":false,"river_places":true,"depth":false} · hide - · show - · ground map',
    ]);
  });

  // (T728, owner 2026-11-14: "when you chang elvel/condition in the card it should not change cindition map layers too")
  it("THE CHART'S PICK IS THE CHART'S: it opens on Flow, and Level in it leaves the map on flow", async () => {
    await mount("conditions");
    await act(async () => { fireEvent.click(screen.getByLabelText("tap the map")); });
    await waitFor(() => expect(screen.queryByTestId("chart")).not.toBeNull());
    const chart = screen.getByTestId("chart").textContent;
    press("chart Level");
    const after = screen.getByTestId("chart").textContent;
    act(() => { fireEvent.click(screen.getAllByLabelText(BACK)[0]!); });
    await waitFor(() => expect(screen.queryByTestId("map-look")).not.toBeNull());
    expect([chart, after, asked]).toEqual(["chart discharge", "chart level", { standing: "discharge", gauges: "flow" }]);
  });
});

/*
 * T126: THE DOTS ARE ASKED AT THE RIVERS' DAY. `gaugeGeoJSON` follows a day only if the Shell hands it one; this pins the hand-over.
 * Mutation: drop `mm.standingHorizon` from `useGaugeGeoJSON(...)` -> gauges stay at 0.
 */
describe("the gauge dots follow the map's day (T126)", () => {
  it("+3 asks the rivers and the dots at +3; Change and +10, which the panel still has, open on now", async () => {
    const at: unknown[] = [];
    for (const start of [undefined, 3, "change", 10] as const) {
      await mount("conditions", start);
      at.push({ ...horizonAsked });
      cleanup();
    }
    expect(at).toEqual([{ standing: 0, gauges: 0 }, { standing: 3, gauges: 3 }, { standing: 0, gauges: 0 }, { standing: 0, gauges: 0 }]);
  });
});
