/**
 * (T1342) THE SHELL'S GAUGE-FIT READ FOR THE VIEW STRIP, wired: the frame's section (`useFrameView`) goes to the speaker and the
 * strip's `conditionsFit` follows it ("none" only on a known no-speaker); a part step and a move to another water read the new
 * reach's; and while a release is carried (`carrying`, T369 D8) NO store is handed to `useFrameView` (the old part against the new
 * store would throw in `middleOf`) and the fit is unknown. The release's reads are stubbed (`useRegsStore`, `useFrameView`):
 * the frame's section is a function of its part, as `frameSection` makes it.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { useContext } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Pressable, Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId, SectionId, StationId, WaterSource } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { HOME, openWater, reduce, type Route } from "@app/ui";
import { LIGHT } from "./theme";

const frameCalls: { store: unknown; part: number | null; item: unknown }[] = [];
vi.mock("@app/ui", async (orig) => {
  const real = await orig<typeof import("@app/ui")>();
  return {
    ...real,
    useRegsStoreQuiet: () => ({ state: "ready", value: { stub: true }, error: null }),
    // section = 100 + part (a part with an even number has a gauge below), unknown (null) with no store
    useFrameViewQuiet: (store: unknown, f: { part: number | null; item: unknown }) => {
      frameCalls.push({ store, part: f.part, item: f.item });
      return { state: "ready", error: null,
               value: { target: null, part: f.part, section: store && f.part !== null ? 100 + f.part : null, here: null } };
    },
  };
});
vi.mock("./MapScreen", () => ({ MapScreen: () => <Text testID="map">map</Text> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("./shell/ShellSheets", () => ({ ShellSheets: () => null }));   // reads the whole manifest: not what this test is about
vi.mock("./shell/WaterModeHost", async () => {
  const { WaterViewsContext } = await import("./ViewSwipe");
  const { ConditionsFitProvider } = await vi.importActual<typeof import("./shell/WaterModeHost")>("./shell/WaterModeHost");
  // the real provider (the Shell's value plus the fit) around a stub body that says the fit and offers the moves
  const Body = (p: { nav: { go: (a: unknown) => void } }) => {
      const views = useContext(WaterViewsContext);
      return (
        <>
          <Text testID="fit">{String(views?.conditionsFit)}</Text>
          <Pressable testID="part2" onPress={() => p.nav.go({ type: "part", part: 2 })}><Text>2</Text></Pressable>
          <Pressable testID="part3" onPress={() => p.nav.go({ type: "part", part: 3 })}><Text>3</Text></Pressable>
          <Pressable testID="other" onPress={() => p.nav.go({ type: "openWater", item: "gnis:2", part: 3 })}><Text>o</Text></Pressable>
        </>
      );
  };
  return {
    WaterModeHost: (p: { frame: never; loader: never; source: never; nav: { go: (a: unknown) => void } }) =>
      <ConditionsFitProvider frame={p.frame} loader={p.loader} source={p.source}><Body nav={p.nav} /></ConditionsFitProvider>,
  };
});
const { Shell } = await import("./Shell");
afterEach(() => { cleanup(); frameCalls.length = 0; });

/** sections 102 (part 2) has a lake station; 103 (part 3) has nothing; a panel with no donors (104) is none as well */
const source = (): WaterSource => ({
  ...makeFixtureSource(),
  panelsFor: async (s: readonly SectionId[]) => new Map(s.filter((x) => Number(x) === 104)
    .map((x) => [x, { members: [], areaKm2: 10 }] as never)),
  lakeStationsFor: async (s: readonly SectionId[]) => new Map(s.filter((x) => Number(x) === 102).map((x) => [x, "08MG012" as StationId])),
  gaugePoints: async () => [],
} as unknown as WaterSource);
const loader = (release: string) => ({ release, manifest: { files: {} } } as unknown as ReleaseLoader);
const tree = (src: WaterSource, route: Route, l: ReleaseLoader) => (
  <GestureHandlerRootView>
    <Shell source={src} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} loader={l}
           tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={route} />
  </GestureHandlerRootView>);
const fit = () => screen.getByTestId("fit").textContent;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });

describe("(T1342) the Shell's gauge fit for the view strip", () => {
  it("the frame's reach speaks: fits; a part step to a reach nothing speaks for: none; back to one that does: fits", async () => {
    render(tree(source(), reduce(HOME, openWater({ item: "gnis:1" as ItemId, part: 2, view: "regs" })), loader("r1")));
    await settle();
    expect(fit()).toBe("fits");
    fireEvent.click(screen.getByTestId("part3"));
    await settle();
    expect(fit()).toBe("none");
    fireEvent.click(screen.getByTestId("part2"));
    await settle();
    expect(fit()).toBe("fits");
  });

  it("a move to another water reads that water's reach, and a panel with no donors is none like the view's refusal", async () => {
    render(tree(source(), reduce(HOME, openWater({ item: "gnis:1" as ItemId, part: 2, view: "regs" })), loader("r1")));
    await settle();
    fireEvent.click(screen.getByTestId("other"));
    await settle();
    expect([fit(), frameCalls.at(-1)?.item]).toEqual(["none", "gnis:2"]);
  });

  it("while a release is carried the water screen (and so the fit's frame read) is not mounted: the old part never meets the new store", async () => {
    const src = source();
    const route = reduce(HOME, openWater({ item: "gnis:1" as ItemId, part: 3, view: "regs" }));
    const view = render(tree(src, route, loader("r1")));
    await settle();
    expect(fit()).toBe("none");
    frameCalls.length = 0;
    view.rerender(tree(src, route, loader("r2")));   // a new release applied with the water open
    expect(frameCalls.filter((c) => c.store !== null)).toEqual([]);
    // the water says it is updating: the strip is not drawn, so there is no Conditions tab to grey
    expect(screen.queryByTestId("fit")).toBeNull();
  });
});
