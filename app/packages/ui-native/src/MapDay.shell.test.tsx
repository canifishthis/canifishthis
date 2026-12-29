/**
 * T49 THROUGH THE REAL SHELL: the map's calendar button and the Regulations page's date pill move ONE day (the Shell's
 * `mapDay`, D7). A day picked in the map's month grid colours the map for it (the status day the map is handed) and is
 * the day the Regulations page's pill shows; "Today" on the page's sheet puts the map back on today. Back closes the
 * date sheet before anything else.
 *
 * MUTATION PIN: the map and the page reading different days — a day state of the water screen's own, or a sheet that
 * moves a day the map does not read — fails here, because each step reads the OTHER surface.
 *
 * The map renderer is replaced by a line saying which day its status was handed, and a button that taps the
 * Chilliwack (no WebGL in jsdom). The status index is a stub on a proven pair; the regulations are the fixture release.
 */
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import type { StatusIndex } from "@app/core";
import { parseManifest, type ItemId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { appBecameActive, HOME, type PairingInput, type StatusSource, type SystemBack } from "@app/ui";
import { LIGHT } from "./theme";

const TAP = { sid: 0 };
vi.mock("./MapScreen", async () => {
  // (T566) a map says the look it was handed is drawn (MapProps.onLookDrawn): the key under it follows that word
  const { useEffect } = await import("react");
  const Drawn = ({ k, on }: { k?: string; on?: (k: string) => void }) => { useEffect(() => { if (k !== undefined) on?.(k); }, [k, on]); return null; };
  return {
  // (T213) the corner (the map's day strip) (day strip and Standard / Salmon) are drawn as the map would
  MapScreen: (p: { lookKey?: string; onLookDrawn?: (k: string) => void; status?: { day: Date } | null; onPressFeature?: (l: string, id: number) => void;
                   corner?: ReactNode }) =>
    <View>
      <Drawn k={p.lookKey} on={p.onLookDrawn} />
      {p.corner}
      <Text testID="map-status">{p.status ? p.status.day.toDateString() : "no status"}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="tap the map"
                 onPress={() => { void p.onPressFeature?.("streams", TAP.sid); }}><Text>map</Text></Pressable>
    </View>,
  };
});
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
const { Shell } = await import("./Shell");
const { openRegsFixture } = await import("@app/data/release/node");
const { openRegsStore } = await import("@app/data/regs");

const H = "d768d6e135e62b99";
const INDEX = { handles: H, reachDigest: "", sections: 0, waters: 0, profiles: 0, codeOn: () => "base",
                profileOf: () => null, profileCodeOn: () => "base", waterCodeOn: () => "base" } as unknown as StatusIndex;
const STATUS: StatusSource = { key: "t49-status", load: async () => INDEX };
const PAIRING: PairingInput = {
  kind: "release",
  manifest: parseManifest({
    format: "app-manifest/2", data_release: "r-t49",
    tiles: { compatible: [`${H}.*`], assets: null, mask: null,
             current: { id: `${H}.aaa`, url: `tiles/${H}.aaa/atlas.pmtiles`, bytes: 1, sha256: "x" } },
    basemap: null, files: {}, regulations: { valid_until: null, versions: null },
  }),
  held: { tiles: null, basemap: null, release: "r-1", files: {} },
};

let androidBack: () => boolean = () => false;
const android: SystemBack = (back) => { androidBack = back; return { sync: () => {}, dispose: () => {} }; };

beforeAll(() => {
  // Wed Oct 21 2026: only the clock is faked, so the timers the render waits on still run
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 9, 21, 9, 30) });
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
});
afterAll(() => { vi.useRealTimers(); });
afterEach(cleanup);

/** A closed sheet slides out on react-native-web and is gone at the end of its animation, which jsdom never plays. */
const slidOut = () => act(() => {
  for (const el of document.querySelectorAll("div"))
    for (const type of ["animationend", "webkitAnimationEnd"]) el.dispatchEvent(new Event(type, { bubbles: true }));
});
/** What the reader sees of the day: the map's status day, its day strip's calendar segment, the legend's closed line, the sheet. */
const look = () => {
  slidOut();
  const button = screen.queryAllByRole("button").find((b) => /^Map coloured for /.test(b.getAttribute("aria-label") ?? ""));
  // (T1211) the key floats behind its chip: opened to read its Closed entry, closed again (no state left behind)
  const chip = screen.queryByTestId("map-key-chip");
  let closed = "no legend";
  if (chip) {
    fireEvent.click(chip);
    closed = screen.queryAllByText(/^Closed( Oct \d+)?$/)[0]?.textContent ?? "no Closed entry";
    fireEvent.click(chip);
  }
  const sheet = screen.queryByText("Which day?") ? `sheet: ${screen.getByText(/^Showing /).textContent}` : "no sheet";
  return `map ${screen.queryByTestId("map-status")?.textContent ?? "gone"} | button ${button?.textContent ?? "none"}`
    + ` | ${closed} | ${sheet}`;
};
/** Android's back, as `BackHandler` reaches the one back: whether the app handled it. */
const back = () => { let handled = false; act(() => { handled = androidBack(); }); return handled; };
const press = (name: string) => act(() => { fireEvent.click(screen.getByRole("button", { name })); });

describe("the one day, from the map's calendar and the page's pill", () => {
  it("a day picked on the map colours the map and is the page's day; the page's Today is the map's today", async () => {
    // (T517) the tap is a section of the Chilliwack IN THE REGS RELEASE (its `part_section`): the dev fixture's own
    // section ids are another sid space ("fixture-local"), and a section none of the water's parts holds is a shown
    // failure now, never a part guessed from its key. The source maps that section to the Chilliwack, as a paired one does.
    const fx = makeFixtureSource();
    const st = await openRegsStore(openRegsFixture());
    TAP.sid = (await st.navRows((await st.itemOrd("gnis:8634"))!)).sections[0]!.sid;
    const source = { ...fx, itemForSection: async (s: number) => (s === TAP.sid ? "gnis:8634" as ItemId : fx.itemForSection(s as never)) };
    render(
      <GestureHandlerRootView>
        <Shell source={source} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME} systemBack={android}
               status={STATUS} pairing={PAIRING} loader={openRegsFixture()} />
      </GestureHandlerRootView>);
    await waitFor(() => expect(screen.getByTestId("map-status").textContent).toBe("Wed Oct 21 2026"));
    // (T566) the key follows the map: it shows once the map has said the coloured look is drawn (the stub says so at once)
    await waitFor(() => expect(screen.queryByTestId("map-key-chip")).toBeTruthy());
    const seen: string[] = [look()];

    press("Map coloured for today. Choose a day");
    seen.push(look());
    press("Saturday, October 10");
    seen.push(look());
    // (T2102) the day pressed closed the sheet. A step keeps it open; back closes the sheet first, and only the sheet
    press("Map coloured for Saturday, October 10. Choose a day");
    press("One day later"); press("One day earlier");
    seen.push(look());
    expect(back()).toBe(true);
    seen.push(look());

    // the water opens on the map's day: the page's pill says Oct 10
    await act(async () => { fireEvent.click(screen.getByLabelText("tap the map")); });
    const pill = () => within(screen.getByTestId("regs-header")).getByRole("button", { name: /, change date$/ });
    // (T498) the pane is built hidden and shown whole: its pill is reachable once it is shown
    await waitFor(() => expect(pill()).toBeTruthy(), { timeout: 20_000 });
    seen.push(`pill ${pill().textContent}`);
    // the pill's sheet is the same calendar, on the same day; its Today puts THE day back on today
    fireEvent.click(pill());
    press("Friday, October 9");
    seen.push(look());                                     // (T2102) closed by the day pressed, on the water's page too
    await waitFor(() => expect(pill().textContent).toBe("Fri, Oct 9"));
    fireEvent.click(pill());
    press("Back to today");
    await waitFor(() => expect(pill().textContent).toBe("Today, Oct 21"));
    seen.push(`pill ${pill().textContent}`);
    // the page's reload for the new day did not close its sheet: back closes it, then leaves the water
    seen.push(`back ${back()}: ${look()} | ${screen.queryByTestId("regs-header") ? "on the water" : "left"}`);
    seen.push(`back ${back()}`);
    await waitFor(() => expect(screen.getByTestId("map-status")).toBeTruthy());
    seen.push(look());

    expect(seen).toEqual([
      "map Wed Oct 21 2026 | button Today | Closed | no sheet",
      "map Wed Oct 21 2026 | button Today | Closed | sheet: Showing today, Wednesday, October 21",
      "map Sat Oct 10 2026 | button Sat, Oct 10 | Closed Oct 10 | no sheet",
      "map Sat Oct 10 2026 | button Sat, Oct 10 | Closed Oct 10 | sheet: Showing Saturday, October 10",
      "map Sat Oct 10 2026 | button Sat, Oct 10 | Closed Oct 10 | no sheet",
      "pill Sat, Oct 10",
      // (T717) the map is kept under the water's page (hidden), coloured as it was left; it takes the page's day after Back
      "map Sat Oct 10 2026 | button none | no legend | no sheet",
      "pill Today, Oct 21",
      "back true: map Sat Oct 10 2026 | button none | no legend | no sheet | on the water",
      "back true",
      "map Wed Oct 21 2026 | button Today | Closed | no sheet",
    ]);
  }, 40_000);
});

// MUTATION: a plain state for the day -> the map and the page stay on a day that is over, and draw closed waters open
describe("(T2092) a day picked ahead that has come", () => {
  afterEach(() => { vi.setSystemTime(new Date(2026, 9, 21, 9, 30)); });
  it("the map, the page and the address follow today again, with the app open or opened again; a day gone by stays", async () => {
    const st = await openRegsStore(openRegsFixture());
    TAP.sid = (await st.navRows((await st.itemOrd("gnis:8634"))!)).sections[0]!.sid;
    const fx = makeFixtureSource(), told: string[] = [];
    const source = { ...fx, itemForSection: async (s: number) => (s === TAP.sid ? "gnis:8634" as ItemId : fx.itemForSection(s as never)) };
    render(
      <GestureHandlerRootView>
        <Shell source={source} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME} systemBack={android}
               onAddress={(a) => { told.push(a.day ? a.day.toDateString() : "today"); }}
               status={STATUS} pairing={PAIRING} loader={openRegsFixture()} />
      </GestureHandlerRootView>);
    await waitFor(() => expect(screen.queryByTestId("map-key-chip")).toBeTruthy());
    const morning = (d: number) => { vi.setSystemTime(new Date(`2026-10-${d}T08:00:00-07:00`)); act(() => { appBecameActive(); }); };
    const pill = () => within(screen.getByTestId("regs-header")).getByRole("button", { name: /, change date$/ });
    press("Map coloured for today. Choose a day");
    press("Thursday, October 22");
    back();
    expect(look()).toBe("map Thu Oct 22 2026 | button Thu, Oct 22 | Closed Oct 22 | no sheet");
    // the page is open on the picked day, and the phone sleeps past it
    await act(async () => { fireEvent.click(screen.getByLabelText("tap the map")); });
    await waitFor(() => expect(pill().textContent).toBe("Thu, Oct 22"), { timeout: 20_000 });
    morning(23);
    await waitFor(() => expect(pill().textContent).toBe("Today, Oct 23"), { timeout: 20_000 });
    back();
    await waitFor(() => expect(look()).toBe("map Fri Oct 23 2026 | button Today | Closed | no sheet"));
    // the day before, picked on purpose, stays
    press("Map coloured for today. Choose a day");
    press("Thursday, October 22");
    back();
    morning(24);
    expect(look()).toBe("map Thu Oct 22 2026 | button Thu, Oct 22 | Closed Oct 22 | no sheet");
    expect(told).toEqual(["today", "Thu Oct 22 2026", "today", "Thu Oct 22 2026"]);
  }, 60_000);
});

/**
 * (T1652) THE MAP SAYS WHEN ITS RULES HAVE ENDED, wired by the Shell: from the release's own last day (`regulations.valid_until`), on
 * the Rules map and on a water's own map, and on no map that draws no rules.
 */
describe("(T1652) the ended rules' bar, through the Shell", () => {
  const ending = (validUntil: string) => {
    const live = openRegsFixture();
    return Object.assign(Object.create(Object.getPrototypeOf(live)), live, {
      manifest: { ...live.manifest, regulations: { ...live.manifest.regulations, valid_until: validUntil } } }) as typeof live;
  };
  const mount = async (validUntil: string, more: { initialDay?: Date; onDayOutside?: () => void } = {}, shows = "Wed Oct 21 2026") => {
    const st = await openRegsStore(openRegsFixture());
    TAP.sid = (await st.navRows((await st.itemOrd("gnis:8634"))!)).sections[0]!.sid;
    const fx = makeFixtureSource();
    const source = { ...fx, itemForSection: async (s: number) => (s === TAP.sid ? "gnis:8634" as ItemId : fx.itemForSection(s as never)) };
    render(
      <GestureHandlerRootView>
        <Shell source={source} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
               tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME} systemBack={android}
               status={STATUS} pairing={PAIRING} loader={ending(validUntil)} {...more} />
      </GestureHandlerRootView>);
    await waitFor(() => expect(screen.getByTestId("map-status").textContent).toBe(shows));
  };
  const bars = () => screen.queryAllByTestId("rules-lapsed").map((b) => b.getAttribute("aria-label"));
  const SAID = "Out of date: these rules were valid to Oct 20, 2026. Check the Province's rules.";
  // waited for: on a busy machine a water's tabs come after its header
  const tab = async (name: string) => {
    const button = await screen.findByRole("tab", { name }, { timeout: 20_000 });
    await act(async () => { fireEvent.click(button); });
  };

  it("the day after the last day: on the Rules map, not on Conditions, and on a water's own map", async () => {
    await mount("2026-10-20");
    expect(bars()).toEqual([SAID]);
    await tab("Conditions");
    expect(bars()).toEqual([]);
    await tab("Rules");
    await waitFor(() => expect(bars()).toEqual([SAID]));
    await act(async () => { fireEvent.click(screen.getByLabelText("tap the map")); });
    await waitFor(() => expect(screen.getByTestId("regs-header")).toBeTruthy(), { timeout: 20_000 });
    expect(bars()).toEqual([]);   // the page has its own sentence (`regs-lapsed`)
    await tab("Map");
    await waitFor(() => expect(bars()).toEqual([SAID]), { timeout: 20_000 });
  }, 40_000);

  // MUTATION: keep the link's day -> the page answers "Open" for a day no regulations cover
  it("(T1674) a link's day after the last day opens as today and says so; the last day itself opens", async () => {
    const said = vi.fn();
    await mount("2027-03-31", { initialDay: new Date(2027, 3, 1, 12), onDayOutside: said });
    expect(said.mock.calls.length).toBe(1);
    cleanup();
    await mount("2027-03-31", { initialDay: new Date(2027, 2, 31, 12), onDayOutside: said }, "Wed Mar 31 2027");
    expect(said.mock.calls.length).toBe(1);
  }, 40_000);

  it("on the last day itself: no bar", async () => {
    await mount("2026-10-21");
    expect(bars()).toEqual([]);
  }, 40_000);
});
