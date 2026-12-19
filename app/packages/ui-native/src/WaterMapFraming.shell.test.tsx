/**
 * (T747, owner 2026-11-14 on the staging site: "i clicked search skeena then clicked view skeena river then it went to
 * this it is the section view but it is fully zoomed out instead of on the first section") THE WATER'S MAP FRAMES THE
 * PART ITS BAR NAMES, whatever way it was reached — through the real Shell on the fixture: a search result's Open, the
 * Regulations view then the Map tab, and the part's own frame (a link or a tap opens at its part). The camera the water's map is
 * handed is compared (its key names the part); the whole-water frame (the route's `whole`, a search result's) frames the whole
 * water (T1483: the corner button and the bar's name line are gone). On a phone and on a wide screen alike (the desktop strip is the one the owner saw; T752's split pane is the same framing in a taller, narrower map: the window's width is provided as the app shell does, so 1512 and 1280 are the split and 390 the phone).
 * The map renderer is a stub that writes down every framing it is handed, as in Search.shell.test.tsx.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SEARCH_BAR } from "@app/core";
import type { ItemId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { HOME, LayoutWidthContext, openWater, reduce, type Route } from "@app/ui";
import { LIGHT } from "./theme";

type Fit = { key: string; bbox: unknown } | null | undefined;
const seen = vi.hoisted(() => ({ fits: [] as { key: string; bbox: unknown }[] }));
vi.mock("./MapScreen", () => ({
  MapScreen: (p: { fit?: Fit }) => {
    const f = p.fit;
    const last = useRef<string | null>(null);
    const said = f ? `${f.key} ${JSON.stringify(f.bbox)}` : "none";
    if (f && last.current !== said) { last.current = said; seen.fits.push({ key: f.key, bbox: f.bbox }); }
    return <View><Text>{`fit ${f?.key ?? "none"}`}</Text></View>;
  },
}));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
const { Shell } = await import("./Shell");
const { openRegsFixtureWithLines } = await import("@app/data/release/node");

const CHILLIWACK = "gnis:8634" as ItemId;
let width = 390;
const size = (w: number, h: number) => {
  width = w;
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: w });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: h });
  window.dispatchEvent(new Event("resize"));
};
afterEach(() => { cleanup(); seen.fits.length = 0; size(390, 844); });
beforeAll(() => size(390, 844));

function mount(start: Route = HOME) {
  render(
    <LayoutWidthContext.Provider value={width}><GestureHandlerRootView>
      <Shell source={makeFixtureSource()} loader={openRegsFixtureWithLines()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={start} systemBack={() => ({ sync: () => {}, dispose: () => {} })}
             feed={{ index: async () => ({ fetchedAt: new Date().toISOString(), stations: {} }) } as never}
             spots={[]} onSaveSpot={async () => {}} />
    </GestureHandlerRootView></LayoutWidthContext.Provider>);
}
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 260)); });
const field = () => screen.getByLabelText(SEARCH_BAR.label) as HTMLInputElement;

/** What the water's Map shows: the camera it was last handed (its key names the part), and that the bar holds no corner button. */
async function drawn() {
  await waitFor(() => expect(screen.queryByTestId("water-map-steps")).not.toBeNull(), { timeout: 20_000 });
  await settle();
  const fit = seen.fits.filter((f) => f.key.startsWith(`${CHILLIWACK}:`)).at(-1) ?? null;
  return { button: screen.queryByTestId("water-map-whole"), fit };
}

const ways = {
  async "search, the result's Open"() {
    mount();
    act(() => { fireEvent.focus(field()); });
    fireEvent.change(field(), { target: { value: "chilliwack river" } });
    await settle(); await settle();
    fireEvent.click(screen.getByRole("button", { name: /^Show Chilliwack River/ }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: /^Open Chilliwack River/ }));
    return drawn();
  },
  async "search, Open, Regulations, then the Map tab"() {
    await ways["search, the result's Open"]();
    fireEvent.click(screen.getAllByRole("tab").find((t) => /Rules/.test(t.textContent ?? ""))!);
    await settle();
    // (T1630) a desktop has no Map tab: its Map is the pane beside the card, drawn all along
    const mapTab = screen.getAllByRole("tab").find((t) => /^Map$/.test(t.textContent ?? ""));
    if (mapTab) fireEvent.click(mapTab);
    return drawn();
  },
};

describe("(T747) the water's Map frames the part its bar names, on every way in", () => {
  for (const [label, w, h] of [["a phone", 390, 844], ["a wide desktop screen (T1630: the Map pane beside the card)", 1512, 738], ["the split pane (T752: a tablet)", 1024, 720]] as const) {
    it(`on ${label}: a search Open draws what the part's own frame draws (the part framed); the route's whole frames the whole water`, async () => {
      size(w, h);
      const got: Record<string, unknown> = {};
      for (const [way, run] of Object.entries(ways)) { got[way] = await run(); cleanup(); seen.fits.length = 0; }
      // the part the camera was framed on (its key ends with the part), opened by its own frame (a link's place or a tap opens at its part)
      const key = (got["search, the result's Open"] as { fit: { key: string } }).fit.key;
      const named = Number(key.slice(`${CHILLIWACK}:`.length));
      expect(Number.isInteger(named)).toBe(true);
      mount(reduce(HOME, openWater({ item: CHILLIWACK, part: named, view: "map" })));
      const own = await drawn();
      expect(own.button).toBeNull();
      expect(own.fit?.key.endsWith(":whole")).toBe(false);
      expect(own.fit?.bbox).not.toBeNull();
      for (const [way, d] of Object.entries(got)) expect({ way, d }).toEqual({ way, d: own });
      // the whole water (a search result's `whole` frame): the camera frames it, and no button offers the part back
      cleanup(); seen.fits.length = 0;
      mount(reduce(HOME, openWater({ item: CHILLIWACK, view: "map", whole: true })));
      const whole = await drawn();
      expect([whole.button, whole.fit?.key]).toEqual([null, `${CHILLIWACK}:whole`]);
    }, 60_000);
  }
});
