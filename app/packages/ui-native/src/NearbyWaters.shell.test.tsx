/** (T1152) A water named at the foot of a Rules page opens on the Rules of its part that is near, on top: Back is the page it was pressed on. The real Shell on the fixture. */
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import type { ItemId, WaterSource } from "@app/data";
import { makeReleaseSource } from "@app/data/release";
import { HOME, LayoutWidthContext, openWater, reduce } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./MapScreen", () => ({ MapScreen: () => <View><Text>map</Text></View> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
const { Shell } = await import("./Shell");
const { openRegsFixtureWithLines } = await import("@app/data/release/node");
afterEach(cleanup);

const CHILLIWACK = "gnis:8634" as ItemId, OTHER = "gnis:3062" as ItemId;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 260)); });
it("opens on the near part's Rules, and Back returns", async () => {
  const asked: [string, number][] = [];
  const signals = { mag: 1, pieces: 1, towns: 0, gauged: false, stocked: false, listed: true, areaHa: null };
  const loader = openRegsFixtureWithLines();
  const source: WaterSource = { ...makeReleaseSource(loader), nearbyWaters: async (item, part) => { asked.push([item, part]);
    return { name: "x", whole: item, regions: ["2"], hits: [{ item: item === CHILLIWACK ? OTHER : CHILLIWACK, name: "Near River", kind: "stream", km: 1, whole: "w", part: 1, signals }] }; } };
  render(
    <LayoutWidthContext.Provider value={390}><GestureHandlerRootView>
      <Shell source={source} loader={loader} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={reduce(HOME, openWater({ item: OTHER, view: "regs", part: 0 }))} systemBack={() => ({ sync: () => {}, dispose: () => {} })}
             feed={{ index: async () => ({ fetchedAt: new Date().toISOString(), stations: {} }) } as never} spots={[]} onSaveSpot={async () => {}} />
    </GestureHandlerRootView></LayoutWidthContext.Provider>);
  const near = async (id: ItemId) => { await waitFor(() => expect(screen.queryByTestId(`nearby-${id}`)).not.toBeNull(), { timeout: 20_000 }); return screen.getByTestId(`nearby-${id}`); };
  const link = await near(CHILLIWACK);
  expect(asked.at(-1)).toEqual([OTHER, 0]);
  fireEvent.click(link); await settle();
  await near(OTHER);
  expect(asked.at(-1)).toEqual([CHILLIWACK, 1]);   // the page asks for its own part's waters: the part it is on
  fireEvent.click(screen.getByTestId("water-back")); await settle();
  await near(CHILLIWACK);
}, 60_000);
