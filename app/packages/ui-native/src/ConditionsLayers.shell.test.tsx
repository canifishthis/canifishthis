/**
 * LEVEL AS ITS OWN VIEW IN THE LAYERS MENU, THROUGH THE REAL SHELL (owner 2026-10-22: "we care about flow. so we dont
 * want to mix flow and level for now. we could have a way to separately view level. (a toggle in layer maybe?)").
 *
 *   - the Conditions map's rail has Layers too, and its sheet opens on Show: Flow (default) · Level · Temperature, then
 *     the ground and that map's own switches (gauges, flow arrows); nothing of the Map tab's (Colour the water by,
 *     private land);
 *   - ONE choice: Level recolours through the colouring engine's standing channel and the gauge roster — the map's look
 *     (modes, groups, hidden and shown layers, ground) is handed unchanged, so the map makes no paint call (the map side
 *     of that is `@app/map` one-engine.render.test "A HORIZON CHANGE");
 *   - the legend strip carries no second Flow / Level switch; the foot's one picker names the quantity shown (T1189: the ramp is gone);
 *   - the Conditions panel's own chart quantity is the same choice, both ways;
 *   - the rail's badge counts the Conditions map's changes there, and the Map tab's on the Map tab.
 *
 * The map renderer is replaced by a line saying what the Shell handed it (no WebGL in jsdom); the engine's standing
 * channel and the gauge roster are the app's own hooks, observed (the quantity each was asked for). The panel is a
 * line saying which quantity its chart was handed, with a button that picks another the way its own control does.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import { CONDITIONS_PICKER } from "@app/core";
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
// (T1302) the quantity is the foot's picker (Flow | Level | Temp), not a Layers-sheet row
const QUANTITY = { Flow: "discharge", Level: "level", Temperature: "temperature" } as const;
const pick = (name: keyof typeof QUANTITY) => act(() => { fireEvent.click(screen.getByTestId(`conditions-show-${QUANTITY[name]}`)); });
const flip = (name: string) => act(() => { fireEvent.click(screen.getByRole("switch", { name })); });
/** The sheet's headings, its radios (chosen *) and switches (on +), whole. */
const sheet = () => [
  screen.getAllByRole("heading").map((h) => h.textContent).filter((h) => h !== "Layers").join(" · "),
  // (T1189) the sheet's radios only: the foot's own picker (Flow | Level | Temp, `conditions-show`) is the same state, pinned in T1189.foot.test.tsx
  screen.getAllByRole("radio").filter((r) => !r.closest('[data-testid="conditions-show"]')).map((r) => `${r.getAttribute("aria-label")}${r.getAttribute("aria-checked") === "true" ? "*" : ""}`).join(" "),
  screen.queryAllByRole("switch")
    .map((r) => `${r.getAttribute("aria-label")}${r.getAttribute("aria-checked") === "true" ? "+" : ""}`).join(" "),
].join(" | ");
const map = () => screen.getByTestId("map-look").textContent;
// (T1189 lane iii) the flow ramp and its title are gone with the owner's "C: forecast row"; the quantity shown is the foot's picker, chosen
const ramp = () => CONDITIONS_PICKER.options.find((o) => screen.getByTestId(`conditions-show-${o.key}`).getAttribute("aria-checked") === "true")?.chip ?? "none";

const CONDITIONS_GROUPS = '{"ownership":false,"obstacles":false,"river_places":true,"depth":false}';

describe("Level as its own view, in the Conditions map's Layers", () => {
  it("the Conditions rail has Layers; its sheet is Map · On the map · This tab, Flow chosen in the foot; no Showing switch in the legend", async () => {
    await mount("conditions");
    const legendSwitch = screen.queryByRole("radiogroup", { name: "Showing" }) !== null;
    press("Choose layers");
    expect([legendSwitch, sheet(), ramp(), asked, map()]).toEqual([
      false,
      "Map · On the map · This tab | Map* Satellite | Spots+ Private land Fish obstacles River place names+ Gauges+ Flow arrows+",
      "Flow",
      { standing: "discharge", gauges: "flow" },
      `modes #1 · groups ${CONDITIONS_GROUPS} · hide mu,mu__edge,mu__label,region,region__edge,region-band,region-names · show stream__arrows · ground map`,
    ]);
  });

  it("LEVEL: the standing channel and the gauges ask level; the look is handed unchanged (no paint)", async () => {
    await mount("conditions");
    press("Choose layers");
    const before = map();
    pick("Level");
    expect([sheet(), ramp(), asked, map(), before]).toEqual([
      "Map · On the map · This tab | Map* Satellite | Spots+ Private land Fish obstacles River place names+ Gauges+ Flow arrows+",
      "Level",
      { standing: "level", gauges: "level" },
      // the SAME modes object (#1), the same groups, hidden and shown layers and ground: nothing for the map to repaint
      `modes #1 · groups ${CONDITIONS_GROUPS} · hide mu,mu__edge,mu__label,region,region__edge,region-band,region-names · show stream__arrows · ground map`,
      `modes #1 · groups ${CONDITIONS_GROUPS} · hide mu,mu__edge,mu__label,region,region__edge,region-band,region-names · show stream__arrows · ground map`,
    ]);
    // and back to Flow: the flow roster again, still no new look
    pick("Flow");
    expect([asked, map()]).toEqual([{ standing: "discharge", gauges: "flow" },
      `modes #1 · groups ${CONDITIONS_GROUPS} · hide mu,mu__edge,mu__label,region,region__edge,region-band,region-names · show stream__arrows · ground map`]);
  });

  it("the Conditions switches: gauges off stops the roster, arrows off leaves the view's own layer undrawn", async () => {
    await mount("conditions");
    press("Choose layers");
    flip("Gauges");
    flip("Flow arrows");
    expect([sheet(), asked.gauges, map()]).toEqual([
      "Map · On the map · This tab | Map* Satellite | Spots+ Private land Fish obstacles River place names+ Gauges Flow arrows",
      "off",
      `modes #1 · groups ${CONDITIONS_GROUPS} · hide mu,mu__edge,mu__label,region,region__edge,region-band,region-names · show - · ground map`,
    ]);
  });

  it("THE SHEET IS SHARED (T1302): the Map tab lists the same rows, and its private land now reaches the "
     + "Conditions map too", async () => {
    await mount("map");
    press("Choose layers");
    const mapSheet = sheet();
    flip("Private land");
    const mapLook = map();
    act(() => { fireEvent.click(screen.getByRole("tab", { name: "Conditions" })); });
    press("Choose layers");
    pick("Level");
    const condLook = map();
    act(() => { fireEvent.click(screen.getByRole("tab", { name: "Rules" })); });
    expect([mapSheet, mapLook, condLook, map()]).toEqual([
      "Map · On the map | Map* Satellite | Spots+ Private land Fish obstacles River place names+",
      'modes #1 · groups {"ownership":true,"obstacles":false,"river_places":true,"depth":false} · hide - · show - · ground map',
      // (the fixture is no proven pair, so both tabs' modes are plain — the same object; T1302: the private land is every tab's now)
      `modes #1 · groups {"ownership":true,"obstacles":false,"river_places":true,"depth":false} · hide mu,mu__edge,mu__label,region,region__edge,region-band,region-names · show stream__arrows · ground map`,
      'modes #1 · groups {"ownership":true,"obstacles":false,"river_places":true,"depth":false} · hide - · show - · ground map',
    ]);
  });

  /*
   * (T728, owner 2026-11-14: "when you chang elvel/condition in the card it should not change cindition map layers too")
   * the map's Level is where the card starts; the card's Flow is the card's alone. Mutation: hand the panel the map's
   * `setFlowParam` as `onParameter` again (`WaterModeHost` -> `WaterConditions`) -> the sheet comes back Flow*.
   */
  it("THE CARD'S PICK IS THE CARD'S: Level on the map still opens a Flow chart; Level in the chart leaves the map on Level", async () => {
    await mount("conditions");
    press("Choose layers");
    pick("Level");
    press("Done");
    await act(async () => { fireEvent.click(screen.getByLabelText("tap the map")); });
    await waitFor(() => expect(screen.queryByTestId("chart")).not.toBeNull());
    // (T728, owner 2026-11-16: "we should fix anything that doesnt seem desirable"; 2026-11-10 "Flow leads, Level
    // auxiliary") the card OPENS on Flow whatever the map shows; a pick inside the card is the card's
    const chart = screen.getByTestId("chart").textContent;
    press("chart Level");
    const after = screen.getByTestId("chart").textContent;
    act(() => { fireEvent.click(screen.getAllByLabelText(BACK)[0]!); });
    await waitFor(() => expect(screen.queryByTestId("map-look")).not.toBeNull());
    press("Choose layers");
    expect([chart, after, asked.standing, sheet()]).toEqual([
      "chart discharge", "chart level", "level",
      "Map · On the map · This tab | Map* Satellite | Spots+ Private land Fish obstacles River place names+ Gauges+ Flow arrows+",
    ]);
  });
});

/*
 * T126: THE DOTS ARE ASKED AT THE RIVERS' HORIZON. `gaugeGeoJSON` follows a horizon only if the Shell hands it one; this
 * pins the hand-over. Mutation: drop `mm.standingHorizon` from Shell's `useGaugeGeoJSON(...)` -> gauges stay at 0.
 */
describe("the gauge dots follow the map's horizon (T126)", () => {
  // (T1189) the map's chips are gone: the day is the foot's tiles' pick (pinned in ForecastRow.test / HorizonShared.test); here the Shell is
  // STARTED on a day, which is the same one horizon state
  it("+3 asks the rivers and the dots at +3; Temperature asks the dots at now, Level both; Change asks Change; +10 opens on Now", async () => {
    await mount("conditions");
    const atNow = { ...horizonAsked };
    cleanup();
    await mount("conditions", 3);
    const atThree = { ...horizonAsked };
    press("Choose layers");
    pick("Temperature");
    const temp = { ...horizonAsked };
    pick("Level");
    const level = { ...horizonAsked };
    cleanup();
    await mount("conditions", "change");
    const change = { ...horizonAsked };
    cleanup();
    await mount("conditions", 10);
    expect([atNow, atThree, temp, level, change, { ...horizonAsked }]).toEqual([
      // (T2151) under Temperature nothing draws the rivers' standings, and they stay as they were: asked anew, they cost a label per section
      { standing: 0, gauges: 0 }, { standing: 3, gauges: 3 }, { standing: 3, gauges: 0 }, { standing: 0, gauges: 0 },
      { standing: "change", gauges: "change" }, { standing: 0, gauges: 0 }]);
  });
});
