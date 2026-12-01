/**
 * (T1342) ONE FAULT, ONE REPORT: a water is open and the release's regs store cannot be loaded. The view that reads the store
 * (stood in for here by a host calling `useRegsStore`, as the water views do) reports it; the Shell's own read for the view
 * strip's fit (`useRegsStoreQuiet`, the same cached load) does not report it again; and the Conditions tab is NOT grey
 * (unknown is not none, rule 32).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useContext } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { setFailureSink } from "@app/core";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { HOME, openWater, reduce, useRegsStore } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("./MapScreen", () => ({ MapScreen: () => <Text testID="map">map</Text> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("./shell/ShellSheets", () => ({ ShellSheets: () => null }));
vi.mock("./shell/WaterModeHost", async () => {
  const { WaterViewsContext } = await import("./ViewSwipe");
  const { ConditionsFitProvider } = await vi.importActual<typeof import("./shell/WaterModeHost")>("./shell/WaterModeHost");
  const Body = (p: { loader: ReleaseLoader | null }) => {
    useRegsStore(p.loader);                       // the water view's own read: the one that reports a failed load
    return <Text testID="fit">{String(useContext(WaterViewsContext)?.conditionsFit)}</Text>;
  };
  return {
    WaterModeHost: (p: { frame: never; loader: ReleaseLoader | null; source: never }) =>
      <ConditionsFitProvider frame={p.frame} loader={p.loader} source={p.source}><Body loader={p.loader} /></ConditionsFitProvider>,
  };
});
const { Shell } = await import("./Shell");

const reports: unknown[] = [];
let restore: () => void;
beforeEach(() => { reports.length = 0; restore = setFailureSink((e) => { reports.push(e); }); vi.spyOn(console, "error").mockImplementation(() => undefined); });
afterEach(() => { cleanup(); restore(); vi.restoreAllMocks(); });

describe("(T1342) a failed store load with a water open", () => {
  it("is reported exactly once, and the Conditions tab stays unknown (not grey)", async () => {
    const loader = { release: "r-broken", manifest: { files: {} } } as unknown as ReleaseLoader;   // opening its store throws
    render(<GestureHandlerRootView>
             <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} loader={loader}
                    tiles={{ atlas: "a", basemap: "b" } as never}
                    initialRoute={reduce(HOME, openWater({ item: "gnis:1" as ItemId, part: 1, view: "regs" }))} />
           </GestureHandlerRootView>);
    await act(async () => { await new Promise((r) => setTimeout(r, 100)); });
    expect([reports.length, screen.getByTestId("fit").textContent]).toEqual([1, "unknown"]);
  });
});
