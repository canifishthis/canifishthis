/**
 * ONE WATER SCREEN, WHICHEVER MAP YOU TAPPED (owner rule 2026-10-21), through the real Shell: the same tap on the Map
 * tab and on the Conditions map opens the same water screen — the same header, the same views, the same reach and
 * "you are here" — with only the view in front different; a sideways swipe moves Regulations <-> Conditions <-> Map;
 * back leaves the water for exactly the map it was tapped on.
 *
 * The map renderer is replaced by a button that taps a section at a point (no WebGL in jsdom); the Conditions panel
 * by a line saying which reach and which "you are here" it was handed. Everything else is the app's, on the fixture.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Pressable, Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";
import { makeFixtureSource } from "@app/data/fixture";
import { makeReleaseSource } from "@app/data/release";
import type { ItemId, SectionId } from "@app/data";
import { HOME, type Route } from "@app/ui";
import { LIGHT } from "./theme";
/** (T405) the water's ‹: "Back" inside a water, "Back to <where it goes>" for the first one (`waterBackName`) */
const BACK = /^Back( to .+)?$/;

/** The section the stub map's button taps, and where on it. */
const TAP: { sid: number; lat: number; lon: number } = { sid: 0, lat: 49.1, lon: -121.6 };

/** The map on screen: (T717) the browse map kept under a water's page is hidden (aria-hidden) and not counted. */
const shownMap = () => screen.queryAllByLabelText("tap the map").find((e) => !e.closest('[aria-hidden="true"]')) ?? null;
vi.mock("./MapScreen", () => ({
  MapScreen: ({ onPressFeature }: { onPressFeature?: (l: string, id: number, lat?: number, lon?: number) => void }) =>
    <Pressable accessibilityRole="button" accessibilityLabel="tap the map"
               onPress={() => { void onPressFeature?.("streams", TAP.sid, TAP.lat, TAP.lon); }}>
      <Text>map</Text>
    </Pressable>,
}));
// the panel is not under test: it says which reach and which "you are here" it was handed, and it takes the body swipe
// the Shell hands it the way the real panel does (ConditionsPanel.test pins that the real one does)
// T214 item 2: these swipe, and the swipe is for a finger: this is a phone
vi.mock("./touchDevice", () => ({ isTouchDevice: () => true }));
vi.mock("./ConditionsPanel", async (importOriginal) => {
  const real = await importOriginal<typeof import("./ConditionsPanel")>();
  const { useContext } = await import("react");
  const { Text } = await import("react-native");
  const { ViewSwipe, WaterViewsContext } = await import("./ViewSwipe");
  return { ...real, ConditionsPanel: ({ section, from }: { section: number; from?: { lat: number } | null }) => {
    const swipe = useContext(WaterViewsContext)?.bodySwipe ?? null;
    const text = <Text>{`panel for ${section} at ${from?.lat ?? "nowhere"}`}</Text>;
    return swipe ? <ViewSwipe swipe={swipe} testId="view-swipe-conditions">{text}</ViewSwipe> : text;
  } };
});
// the Regulations view is the real one; beside it, the water and part it was handed (what the page opens on)
vi.mock("./WaterScreen", async (importOriginal) => {
  const real = await importOriginal<typeof import("./WaterScreen")>();
  const { Text } = await import("react-native");
  return { ...real, WaterScreen: (p: Parameters<typeof real.WaterScreen>[0]) =>
    <><real.WaterScreen {...p} /><Text testID="regs-on">{`regs on ${p.item} part ${p.part}`}</Text></> };
});
const { Shell } = await import("./Shell");
const { openRegsFixture, openRegsFixtureWithLines, regsFixtureUnnamedTaps, sectionNames } = await import("@app/data/release/node");

afterEach(cleanup);
beforeAll(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
  window.dispatchEvent(new Event("resize"));
});

const CHILLIWACK = "gnis:8634" as ItemId;
const { partName, partRowAria, partWhere, placeLine, WATER_MAP_WORDS } = await import("@app/core");
const { loadWaterGroup, openRegsStore } = await import("@app/data/regs");
/** (T768, T1483) What the water's title says for the group's part `i` (`"top"`: the last): "From A to B" by its ends, the
 *  water's own line for a water of one part, from the water's own group — the one content pin is conformance
 *  waterGroup.fixture.test.ts, so a new part end moves no line here. */
const GROUPS = openRegsStore(openRegsFixtureWithLines());
async function group(item: string) { return loadWaterGroup(await GROUPS, item); }
async function barOf(item: string, i: number | "top") {
  const g = await group(item), at = i === "top" ? g.parts.length - 1 : i;
  return g.parts.length === 1 ? partWhere(g, at) : placeLine(partName(g, at));
}
const UNNAMED = 99_999 as SectionId;
const pan = (dx: number) => [
  { absoluteX: 200, x: 200, translationX: 0, translationY: 0 },
  { absoluteX: 200 + dx / 2, x: 200 + dx / 2, translationX: dx / 2, translationY: 0 },
  { absoluteX: 200 + dx, x: 200 + dx, translationX: dx, translationY: 0, velocityX: 0, velocityY: 0 },
];
const swipe = (id: string, dx: number) => act(() => { fireGestureHandler(getByGestureTestId(id), pan(dx)); });

const regsShown = () => screen.queryByText("Regulations unavailable: no data release is open") !== null;
const panel = () => screen.queryByText(/^panel for /)?.textContent ?? "no panel";

/**
 * What a reader sees: the back row's words, the water's view strip (selected marked *), the title, the regs page or
 * the Conditions panel, and the bottom bar's tabs (selected marked *) — or the map.
 */
const look = () => {
  const strip = screen.queryByRole("tablist", { name: "Views of this water" });
  const views = strip ? within(strip).getAllByRole("tab").map((t) =>
    `${t.getAttribute("aria-label")}${t.getAttribute("aria-selected") === "true" ? "*" : ""}`).join(" · ") : "no strip";
  const back = screen.queryAllByLabelText(BACK).map((b) => b.getAttribute("aria-label")).join() || "no back";
  const bar = screen.queryByRole("tab", { name: "Spots" })
    ? ["Rules", "Conditions", "Facts", "Spots", "More"].map((k) =>
      `${k}${screen.getByRole("tab", { name: k }).getAttribute("aria-selected") === "true" ? "*" : ""}`).join(" ")
    : "no bar";
  const title = screen.queryByText("Chilliwack River") ? "Chilliwack River" : "no title";
  const body = regsShown() ? "regs page" : shownMap() ? "the map" : screen.queryByTestId("water-map-no-place") ? "no place for a map" : panel();   // (T2005) no release here: no part to frame
  return `${back} | ${views} | ${title} | ${body} | ${bar}`;
};

async function mount(tab: "map" | "conditions", sid?: SectionId, loader?: ReturnType<typeof openRegsFixture>) {
  const source = makeFixtureSource();
  const water = await source.water(CHILLIWACK);
  TAP.sid = sid ?? water!.sections[1]!;
  expect(TAP.sid).not.toBe(water!.sections[0]);           // a reach that is NOT the water's first
  const start: Route = { ...HOME, tab };
  render(
    <GestureHandlerRootView>
      <Shell source={source} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={start} loader={loader} />
    </GestureHandlerRootView>);
  return TAP.sid;
}
const tapMap = async () => {
  await act(async () => { fireEvent.click(shownMap()!); });
};
/** Waits for a LOAD (a tap or a step reads the release), so it carries this file's load deadline, as its twins in
 *  apps/mobile do. (T751) It had testing-library's default 1 s: a step into another water holds the old view for up to
 *  PANE_HOLD_MS (1.2 s) while the next loads, so a read slower than 1 s (a loaded CI runner) failed here with the old
 *  view still up, "expected false to be true". The condition is what is waited for; the deadline only bounds a hang. */
const until = async (f: () => boolean) => waitFor(() => expect(f()).toBe(true), { timeout: 20_000 });
const titled = () => screen.queryByText("Chilliwack River") !== null;

describe("one water screen, whichever map you tapped", () => {
  it("the same tap on the Map tab and on the Conditions map: the same screen, only the front view differs", async () => {
    const seen: Record<string, string> = {};
    const sid = await mount("map");
    await tapMap();
    await until(() => regsShown() && titled());
    seen.mapFront = look();
    fireEvent.click(screen.getByRole("tab", { name: "Conditions" }));
    await until(titled);
    seen.mapConditions = look();
    cleanup();

    await mount("conditions");
    await tapMap();
    await until(() => panel() !== "no panel" && titled());
    seen.condFront = look();
    fireEvent.click(screen.getByRole("tab", { name: "Rules" }));
    await until(() => regsShown() && titled());
    seen.condRegulations = look();

    expect(seen).toEqual({
      mapFront: "Back | Rules* · Conditions · Facts · Map | Chilliwack River | regs page | no bar",
      mapConditions: `Back | Rules · Conditions* · Facts · Map | Chilliwack River | panel for ${sid} at 49.1 | no bar`,
      condFront: `Back | Rules · Conditions* · Facts · Map | Chilliwack River | panel for ${sid} at 49.1 | no bar`,
      condRegulations: "Back | Rules* · Conditions · Facts · Map | Chilliwack River | regs page | no bar",
    });
    // the same screen: strip, title and body equal view for view — only where back goes (each map) differs
    const strip = (s: string) => s.replace(/^\w+ \| /, "");
    expect([strip(seen.mapFront!), strip(seen.mapConditions!)])
      .toEqual([strip(seen.condRegulations!), strip(seen.condFront!)]);
  });

  // T1189 (owner 2026-11-28): the strip is Rules · Conditions · Info · Map, so Conditions -> Map passes through Info
  it("from the Conditions map: swipe Conditions -> Rules -> Conditions -> Info -> Map; back is the Conditions map", async () => {
    const sid = await mount("conditions");
    const seen = [look()];
    await tapMap();
    await until(() => panel() !== "no panel" && titled()); seen.push(look());
    swipe("view-swipe-header", 120);                        // finger right: Regulations
    await until(regsShown); seen.push(look());
    swipe("view-swipe-body", -120);                         // anywhere on the Regulations view: Conditions
    await until(() => !regsShown()); seen.push(look());
    swipe("view-swipe-conditions", -120);                   // on the Conditions body: Info
    await until(() => titled() && screen.queryByTestId("water-info") !== null); seen.push(look());
    swipe("view-swipe-info", -120);                         // on the Info body: Map
    await until(() => titled() && shownMap() !== null); seen.push(look());
    act(() => { fireEvent.click(screen.getByLabelText(BACK)); });
    seen.push(look());
    expect(seen).toEqual([
      "no back | no strip | no title | the map | Rules Conditions* Facts Spots More",
      `Back | Rules · Conditions* · Facts · Map | Chilliwack River | panel for ${sid} at 49.1 | no bar`,
      "Back | Rules* · Conditions · Facts · Map | Chilliwack River | regs page | no bar",
      `Back | Rules · Conditions* · Facts · Map | Chilliwack River | panel for ${sid} at 49.1 | no bar`,
      "Back | Rules · Conditions · Facts* · Map | Chilliwack River | no panel | no bar",
      "Back | Rules · Conditions · Facts · Map* | Chilliwack River | no place for a map | no bar",
      // back from any view leaves the water: the Conditions map, as it was
      "no back | no strip | no title | the map | Rules Conditions* Facts Spots More",
    ]);
  });

  it("from the Map tab: back from any view is the Map tab", async () => {
    await mount("map");
    await tapMap();
    await until(() => regsShown() && titled());
    fireEvent.click(screen.getByRole("tab", { name: "Conditions" }));
    act(() => { fireEvent.click(screen.getByLabelText(BACK)); });
    expect(look()).toBe("no back | no strip | no title | the map | Rules* Conditions Facts Spots More");
  });

  it("(T53, T1545) an unnamed reach: Regulations · Conditions · Facts · Map from either map; the Map tab puts Regulations in front", async () => {
    await mount("conditions", UNNAMED);
    await tapMap();
    await until(() => panel() !== "no panel");
    const opened = look();
    swipe("view-swipe-conditions", 120);                    // its Regulations is to the left of Conditions
    await until(regsShown);
    const swiped = look();
    act(() => { fireEvent.click(screen.getByLabelText(BACK)); });
    const backed = look();
    cleanup();
    await mount("map", UNNAMED);
    await tapMap();
    await until(regsShown);
    const mapOpened = look();
    const on = screen.getByTestId("regs-on").textContent;
    act(() => { fireEvent.click(screen.getByLabelText(BACK)); });
    expect([opened, swiped, backed, mapOpened, on, look()]).toEqual([
      `Back | Rules · Conditions* · Facts · Map | no title | panel for ${UNNAMED} at 49.1 | no bar`,
      "Back | Rules* · Conditions · Facts · Map | no title | regs page | no bar",
      // a view move replaced the frame: one back leaves the reach
      "no back | no strip | no title | the map | Rules Conditions* Facts Spots More",
      // the Map tab opens the very same screen with Regulations in front; only where back goes differs
      "Back | Rules* · Conditions · Facts · Map | no title | regs page | no bar",
      "regs on null part null",
      "no back | no strip | no title | the map | Rules* Conditions Facts Spots More",
    ]);
  });

});

// (T667) its own block: the tests above run on the fixture SOURCE (their sections are invented), this one on the regs
// fixture release (its sections are named, never numbered)
describe("one water screen, on the regs fixture release", () => {
  it("(T53) on the regs fixture release: an unnamed reach is titled with the store's name on both its views", async () => {
    // (T667) never by its handle (578, 576, 638, …: it moved with four of the last five builds), and (r-46e4355a7277)
    // not by a stream key either: the fixture keeps a SAMPLE of unnamed reaches that moves with every re-cut (stream
    // 354088147:0, named here until then, left it). Any unnamed stream of the fixture will do: its first
    const [unnamed] = await sectionNames(openRegsFixtureWithLines()).unnamedStreams();
    // (T768) its name is the PIPELINE's for that section (the golden taps' `unnamed`), not a pattern the app could
    // satisfy with any name
    const golden = regsFixtureUnnamedTaps().find((u) => u.handle === unnamed)?.name;
    expect(golden).toMatch(/^Unnamed stream · Regions? \d/);
    await mount("conditions", unnamed as SectionId, openRegsFixture());
    await tapMap();
    const title = () => screen.queryAllByTestId("water-title").map((t) => t.textContent).join(" | ");
    await until(() => panel() !== "no panel" && title() !== "");
    const cond = [title(), panel()];
    swipe("view-swipe-conditions", 120);
    await waitFor(() => expect(screen.getByTestId("keep-tab")).toBeTruthy(), { timeout: 20_000 });
    // the Regulations view's name row carries its date pill too: the heading is the name
    expect([cond, screen.getByRole("heading", { name: /Unnamed/ }).textContent,
            screen.getByTestId("regs-on").textContent]).toEqual([
      [golden, `panel for ${unnamed} at 49.1`], golden, "regs on null part null"]);
  }, 40_000);
});

describe("the water's Map view and the rest of the water screen agree (P15 follow-ups, on the regs fixture release)", () => {
  /** The water screen opened straight on a water's Map view, on the release (the map's parts come from it). */
  async function onMap(item: string, part: number) {
    const start: Route = { mode: "water", from: { ...HOME, tab: "map" },
                           stack: [{ item: item as ItemId, part, tapSid: null, at: null, view: "map" }] };
    render(
      <GestureHandlerRootView>
        {/* (T1483) the title says the part's place only under a water's name: the release names the water */}
        <Shell source={makeReleaseSource(openRegsFixture())} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={start} loader={openRegsFixture()} />
      </GestureHandlerRootView>);
    await waitFor(() => expect(screen.getByTestId("water-place")).toBeTruthy(), { timeout: 20_000 });
  }
  const where = () => screen.getByTestId("water-place").textContent;

  it("ONE WATER SCREEN: ▲ twice on the map, then Regulations — the page is on the STEPPED part, and so is the map again", async () => {
    // (T680) the parts by their ends, never by number: a cut below them renumbers both
    const names = sectionNames(openRegsFixtureWithLines());
    const start = await names.part(CHILLIWACK, "chilliwack_vedder_rivers__vedder_crossing_bridge_200_m_upstream",
      "chilliwack_vedder_rivers__tamihi_rapids_bridge");
    // (T768) the part above the Slesse Creek signs, by a place on it (1.7 km up the main stem): a part named by its two
    // ends would vanish with a new end inside it (tools/part-end-proof.mjs)
    const twoUp = await names.partAt(CHILLIWACK, 380887781, 25_000);
    await onMap(CHILLIWACK, start);
    fireEvent.click(screen.getByRole("button", { name: "Upstream" }));
    fireEvent.click(screen.getByRole("button", { name: "Upstream" }));
    const stepped = where();
    fireEvent.click(screen.getByRole("tab", { name: "Rules" }));
    await until(() => screen.queryByTestId("regs-on") !== null);
    const regs = screen.getByTestId("regs-on").textContent;
    fireEvent.click(screen.getByRole("tab", { name: "Map" }));
    await waitFor(() => expect(screen.getByTestId("water-place")).toBeTruthy(), { timeout: 20_000 });
    const slesse = await barOf(CHILLIWACK, (await group(CHILLIWACK)).parts.findIndex((p) => p.partIx === twoUp));
    expect([stepped, regs, where()]).toEqual([
      slesse,
      // (T517) part_ix is river order, mouth first: two up from the Vedder Crossing part is the Slesse Creek one
      `regs on gnis:8634 part ${twoUp}`,
      slesse]);
  }, 40_000);

  it("across waters: ▲ on the Vedder opens the Chilliwack's map at its lowest part IN ITS PLACE (owner 2026-10-22 " +
     "late: a river that changes its name is ONE system), so to and fro never stacks and ONE back from the Chilliwack " +
     "is the Map tab", async () => {
    // (T517) the Vedder is two parts (a salmon-cut run, apart while no salmon is read); the Chilliwack meets its upper one
    const upper = await sectionNames(openRegsFixtureWithLines()).part("gnis:3062",
      "chilliwack_vedder_rivers__vedder_crossing_bridge_200_m_downstream", "chilliwack_vedder_rivers__vedder_crossing_bridge");
    await onMap("gnis:3062", upper);
    const vedderTop = await barOf("gnis:3062", "top"), chwMouth = await barOf(CHILLIWACK, 0);
    // (T849) every tap waits for a settled screen (the bar at the place the last step left it, not busy through a read,
    // the arrow there and enabled): a tap that lands before that moves nothing and the wait after it cannot succeed
    const settledAt = (place: string, button: string) => () => {
      const b = screen.queryByRole("button", { name: button });
      const bar = screen.queryByTestId("water-map-bar");
      return where().startsWith(place) && b !== null && b.getAttribute("aria-disabled") !== "true"
        && bar !== null && bar.getAttribute("aria-busy") !== "true";
    };
    // (T1483) a step into another water asks first ("Go to <water>?"): the tap presses Go too
    const tap = async (place: string, button: string) => {
      await until(settledAt(place, button));
      act(() => { fireEvent.click(screen.getByRole("button", { name: button })); });
      act(() => { fireEvent.click(screen.getByRole("button", { name: `Go to ${button.split(" into ")[1]}` })); });
    };
    const seen = [where()];
    await tap(vedderTop, "Upstream into Chilliwack River");
    await until(() => where().startsWith(chwMouth));
    seen.push(`${where()} | ${screen.getByLabelText(BACK).getAttribute("aria-label")}`);
    await tap(chwMouth, "Downstream into Vedder River");
    await until(() => where().startsWith(vedderTop));
    seen.push(`${where()} | ${screen.getByLabelText(BACK).getAttribute("aria-label")}`);
    await tap(vedderTop, "Upstream into Chilliwack River");
    await until(() => where().startsWith(chwMouth));
    seen.push(`${where()} | ${screen.getByLabelText(BACK).getAttribute("aria-label")}`);
    act(() => { fireEvent.click(screen.getByLabelText(BACK)); });
    seen.push(screen.queryByTestId("water-place") ? where() : "the Map tab");
    expect(seen).toEqual([
      vedderTop,
      // one system: the Chilliwack replaced the Vedder, so one ‹ leaves them both
      `${chwMouth} | Back`, `${vedderTop} | Back`, `${chwMouth} | Back`,
      "the Map tab"]);
  }, 40_000);
});

describe("ONE MAP ENTRY (T71, owner call 3, 2026-10-22: \"Keep only one Map entry (the view strip; drop the header's Map button)\")", () => {
  /** The water screen opened on a water's Regulations view, through the real Shell, on the regs fixture release. */
  async function onRegs(item: string, part: number) {
    const start: Route = { mode: "water", from: { ...HOME, tab: "map" },
                           stack: [{ item: item as ItemId, part, tapSid: null, at: null, view: "regs" }] };
    render(
      <GestureHandlerRootView>
        <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={start} loader={openRegsFixture()} />
      </GestureHandlerRootView>);
    await waitFor(() => expect(screen.getByTestId("keep-tab")).toBeTruthy(), { timeout: 20_000 });
  }
  /** Every control on the water screen whose name says Map: [role, name]. A control's name is its aria-label, else its
   *  words. The × ("Close, back to Map") LEAVES the water for the Map tab —
   *  it is not a way to this water's map, so it is left out by name, exactly (the ‹ says "Back", T2101). */
  const LEAVING = new Set(["Close, back to Map"]);
  const mapEntries = () => [...screen.getByTestId("water-frame").querySelectorAll("[role=button],[role=tab],[role=link]")]
    .map((e) => [e.getAttribute("role"), e.getAttribute("aria-label") ?? e.textContent ?? ""])
    .filter(([, name]) => /\bmap\b/i.test(name!) && !LEAVING.has(name!));

  it("on the Regulations view the water's Map is offered once — the view strip's tab — and the header has no action " +
     "(T150: no Parts either); the strip's Map opens the water's Map view on the part being read", async () => {
    // (T517) part 1 in river order: the mouth's salmon-cut neighbour, "Orange triangular boundary signs → Tamihi Rapids Bridge"
    await onRegs(CHILLIWACK, 1);
    // (T379) load-proof: the header is waited for itself, not read on the strength of the tab's arrival
    await waitFor(() => expect(screen.getByTestId("regs-header")).toBeTruthy(), { timeout: 20_000 });
    const leaving = [screen.getByLabelText(BACK).getAttribute("aria-label"), screen.getByTestId("water-close").getAttribute("aria-label")];
    const seen: unknown[] = [leaving, mapEntries(), screen.queryByTestId("regs-action"),
                             // (T1140) the one press in the header that names parts is the line to the other parts (it
                             // opens THIS water's Map with its list open: Shell.partsLine.test.tsx), never a Parts sheet
                             within(screen.getByTestId("regs-header")).queryAllByRole("button", { name: /parts/i })
                               .map((b) => b.getAttribute("aria-label"))];
    fireEvent.click(screen.getByRole("tab", { name: "Map" }));
    await waitFor(() => expect(screen.getByTestId("water-map-regs")).toBeTruthy(), { timeout: 20_000 });
    // (T1483) the map's bar draws no name: the part it opened on is the parts list's checked row
    fireEvent.click(screen.getByTestId("water-map-parts-toggle"));
    seen.push(within(screen.getByTestId("water-map-parts-list")).getAllByRole("radio").map((r) => r.getAttribute("aria-checked")));
    expect(seen).toEqual([["Back", "Close, back to Rules"], [["tab", "Map"]], null, [expect.stringMatching(new RegExp(`→.+\\. ${WATER_MAP_WORDS.partsOthers}$`))],
                          (await group(CHILLIWACK)).parts.map((_, k) => String(k === 1))]);
  }, 40_000);
});

describe("THE PARTS LIST IN THE MAP VIEW (T150, owner 2026-10-23: \"dont we want to remove 'parts' from reg page since map " +
         "is now at the top tabs?\")", () => {
  it("the Map view lists every part by name under the map — closed, then open as a radio group with the part shown " +
     "checked — and a pick moves the frame's part: the map, and the Regulations view's part name", async () => {
    const start: Route = { mode: "water", from: { ...HOME, tab: "map" },
                           // (T517) part 0 is the mouth (river order)
                           stack: [{ item: CHILLIWACK as ItemId, part: 0, tapSid: null, at: null, view: "map" }] };
    render(
      <GestureHandlerRootView>
        <Shell source={makeReleaseSource(openRegsFixture())} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={start} loader={openRegsFixture()} />
      </GestureHandlerRootView>);
    await waitFor(() => expect(screen.getByTestId("water-map-parts-toggle")).toBeTruthy(), { timeout: 20_000 });
    const toggle = () => screen.getByTestId("water-map-parts-toggle");
    const rows = () => within(screen.getByTestId("water-map-parts-list")).getAllByRole("radio")
      .map((r) => [r.getAttribute("aria-label"), r.getAttribute("aria-checked")]);
    const closed = [toggle().getAttribute("aria-label"), toggle().getAttribute("aria-expanded"),
                    screen.queryByTestId("water-map-parts-list")];
    fireEvent.click(toggle());
    const open = [toggle().getAttribute("aria-label"), toggle().getAttribute("aria-expanded"),
                  screen.getByTestId("water-map-parts-list").getAttribute("aria-label"), rows()];
    const gc = await group(CHILLIWACK);
    expect([closed, open]).toEqual([
      [`Show all ${gc.parts.length} parts`, "false", null],
      ["Hide the list of parts", "true", "Parts of this water",
        gc.parts.map((_, k) => [partRowAria(gc, k), String(k === 0)])]]);
    // the pick: part 3 of the list (a rule set of its own: the Regulations view names it by its own ends) — the map's
    // bar says so, the list stays open on that row (T1833), and the Regulations view reads that part
    const name2 = within(screen.getByTestId("water-map-parts-list")).getAllByRole("radio")[2]!.getAttribute("aria-label")!.split(", part ")[0];
    fireEvent.click(screen.getByTestId("water-map-part-2"));
    await waitFor(() => expect(screen.getByTestId("water-place").textContent).toBe(placeLine(partName(gc, 2))), { timeout: 20_000 });
    const after = [screen.getByTestId("water-place").textContent, rows().map(([, on]) => on),
                   toggle().getAttribute("aria-label")];
    fireEvent.click(screen.getByRole("tab", { name: "Rules" }));
    // (T369) load-proof: the place label itself is waited for (the page may hold its spinner a moment after the tab)
    await waitFor(() => expect(screen.getByTestId("regs-place")).toBeTruthy(), { timeout: 20_000 });
    expect([...after, screen.getByTestId("regs-place").getAttribute("aria-label")])
      .toEqual([placeLine(name2!), gc.parts.map((_, k) => String(k === 2)), "Hide the list of parts", expect.stringContaining(name2!.split(" → ")[0]!)]);
  }, 60_000);

  // (T2101, owner 2026-12-28, ui-find-12) it took two taps: the first only shut the list
  it("one tap on Back leaves the river, the list of parts open or not", async () => {
    const start: Route = { mode: "water", from: { ...HOME, tab: "map" },
                           stack: [{ item: CHILLIWACK as ItemId, part: 0, tapSid: null, at: null, view: "map", parts: true }] };
    render(
      <GestureHandlerRootView>
        <Shell source={makeReleaseSource(openRegsFixture())} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={start} loader={openRegsFixture()} />
      </GestureHandlerRootView>);
    await waitFor(() => expect(screen.getByTestId("water-map-parts-list")).toBeTruthy(), { timeout: 20_000 });
    const back = screen.getByLabelText(BACK);
    expect(back.getAttribute("aria-label")).toBe("Back");
    act(() => { fireEvent.click(back); });
    expect([screen.queryByTestId("water-frame"), screen.queryByRole("tab", { name: "Spots" }) !== null]).toEqual([null, true]);
  }, 60_000);
});
