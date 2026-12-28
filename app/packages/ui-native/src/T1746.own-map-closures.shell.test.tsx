/**
 * (T1746) A WATER'S OWN MAP IS TOLD WHAT CLOSES A LINE OVER THE BOOK'S DAY: DFO's finfish closures (read from the salmon) and the book's
 * one-bank closures, as the Rules map is, and (T1801) the closed part of a lake. Also on a link straight to a water on the website, where no browse map is in front: the salmon
 * files wait for a map's first report, and this map's counts. Through the real Shell on the fixture; the map renderer is a stub.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { makeFixtureSource } from "@app/data/fixture";
import { finfishDayLabels, type SalmonFacts, type StatusIndex } from "@app/core";
import { parseManifest, type ItemId } from "@app/data";
import { HOME, LayoutWidthContext, openWater, reduce, type PairingInput, type StatusSource } from "@app/ui";
import { LIGHT } from "./theme";

type Stub = { salmon?: { facts: SalmonFacts; day: Date } | null; halves?: { halves: ReadonlyMap<number, string> } | null;
              closedParts?: { parts?: Readonly<Record<string, unknown>> } | null;
              onRegion?: (r: string | null, from?: "tap") => void };
const map: { report?: Stub["onRegion"] } = {};
vi.mock("./MapScreen", () => ({
  MapScreen: (p: Stub) => {
    map.report = p.onRegion;
    const closed = p.salmon ? finfishDayLabels(p.salmon.facts, p.salmon.day).join(",") : "none";
    return <Text testID="map-closures">{`DFO closes ${closed} · one bank ${p.halves ? [...p.halves.halves].join(" ") : "none"} · lake part ${p.closedParts ? Object.keys(p.closedParts.parts ?? {}).join(" ") : "none"}`}</Text>;
  },
}));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
const { Shell } = await import("./Shell");
const { openRegsFixture } = await import("@app/data/release/node");
afterEach(cleanup);

const H = "d768d6e135e62b99";
const INDEX = { handles: H, reachDigest: "", sections: 0, waters: 0, profiles: 0, codeOn: () => "base",
                profileOf: () => null, profileCodeOn: () => "base", waterCodeOn: () => "base" } as unknown as StatusIndex;
/** two chains: the second closed to all fishing every day (`f`); and one section with a bank the book closes */
const FACTS = { handles: H, chains: 2, chainOf: () => 0,
                payload: { chains: [{ m: [0, 3], sp: [[0, 0]] }, { m: [0, 3], sp: [[0, 1]] }], verdicts: [{}, { f: 1 }], bs: { "7": 1 },
                           lp: { outlet: { g: [[-127, 54], [-127, 54.1], [-127.1, 54], [-127, 54]], d: [[1, 366]], i: "wbk:1" } } } } as unknown as SalmonFacts;
const STATUS: StatusSource = { key: "t1746-status", load: async () => INDEX };
const PAIRING: PairingInput = {
  kind: "release",
  manifest: parseManifest({
    format: "app-manifest/2", data_release: "r-t1746",
    tiles: { compatible: [`${H}.*`], assets: null, mask: null,
             current: { id: `${H}.aaa`, url: `tiles/${H}.aaa/atlas.pmtiles`, bytes: 1, sha256: "x" } },
    basemap: null, files: {}, regulations: { valid_until: null, versions: null },
  }),
  held: { tiles: null, basemap: null, release: "r-1", files: {} },
};
const own = () => screen.getByTestId("map-closures").textContent;
const TOLD = "DFO closes s1 · one bank 7,R · lake part outlet";
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 260)); });

describe("(T1746) a link straight to a water's own map", () => {
  const mount = (prefetch: boolean) => render(
    <LayoutWidthContext.Provider value={390}><GestureHandlerRootView>
      <Shell source={{ ...makeFixtureSource(), salmonFacts: async () => FACTS, salmonHead: async () => FACTS }} loader={openRegsFixture()}
             palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} prefetch={prefetch}
             tiles={{ atlas: "a", basemap: "b" } as never} status={STATUS} pairing={PAIRING}
             initialRoute={reduce(HOME, openWater({ item: "gnis:8634" as ItemId, part: null, view: "map" }))} />
    </GestureHandlerRootView></LayoutWidthContext.Provider>);

  it("the website: nothing is read before this map's first report; then it has the closures", async () => {
    mount(true); await settle();
    await waitFor(() => expect(map.report).toBeTypeOf("function"));
    expect(own()).toBe("DFO closes none · one bank none · lake part none");
    // (T1266) a tap before the map is painted is not its first report
    act(() => { map.report!("1", "tap"); }); await settle();
    expect(own()).toBe("DFO closes none · one bank none · lake part none");
    act(() => { map.report!("1"); });
    await waitFor(() => expect(own()).toBe(TOLD));
  }, 40_000);

  it("a phone holds the files: it has them at once and the map is asked nothing", async () => {
    mount(false);
    await waitFor(() => expect(own()).toBe(TOLD));
    expect(map.report).toBeUndefined();
  }, 40_000);
});
