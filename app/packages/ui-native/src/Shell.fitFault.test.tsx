/**
 * (T1342) THE FIT'S FRAME READ SITS UNDER THE WATER SCREEN'S BOUNDARY: when it throws while drawing (a part with no `part_geo` row:
 * `middleOf`), the water screen says it could not be drawn, with its Go back, the fault is reported once, and the app root is not
 * reached (the render does not throw). The real `WaterModeHost`; its views are stubbed (`later`), the quiet frame read throws.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { setFailureSink } from "@app/core";
import { makeFixtureSource } from "@app/data/fixture";
import type { ItemId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { HOME, openWater, reduce } from "@app/ui";
import { LIGHT } from "./theme";

vi.mock("@app/ui", async (orig) => ({
  ...(await orig<typeof import("@app/ui")>()),
  useRegsStoreQuiet: () => ({ state: "ready", value: { stub: true }, error: null }),
  useFrameViewQuiet: () => { throw new Error("frame: part 3 has no part_geo row"); },
}));
vi.mock("./MapScreen", () => ({ MapScreen: () => <Text testID="map">map</Text> }));
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("./shell/ShellSheets", () => ({ ShellSheets: () => null }));
vi.mock("./later", () => ({ WaterScreen: () => <Text testID="water">water</Text>, WaterConditions: () => null, WaterInfo: () => null,
                           WaterMap: () => null, WaterMapView: () => null }));
const { Shell } = await import("./Shell");

const reports: unknown[] = [];
let restore: () => void;
beforeEach(() => { reports.length = 0; restore = setFailureSink((e) => { reports.push(e); }); vi.spyOn(console, "error").mockImplementation(() => undefined); });
afterEach(() => { cleanup(); restore(); vi.restoreAllMocks(); });

describe("(T1342) a fault in the fit's frame read", () => {
  it("ends the water screen only: its own line and Go back, one report, the app root not reached", async () => {
    const loader = { release: "r1", manifest: { files: {} } } as unknown as ReleaseLoader;
    expect(() => render(<GestureHandlerRootView>
      <Shell source={makeFixtureSource()} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}} loader={loader}
             tiles={{ atlas: "a", basemap: "b" } as never}
             initialRoute={reduce(HOME, openWater({ item: "gnis:1" as ItemId, part: 3, view: "regs" }))} />
    </GestureHandlerRootView>)).not.toThrow();
    await act(async () => { await new Promise((r) => setTimeout(r, 100)); });
    expect(screen.getByRole("alert").textContent).toMatch(/could not be drawn/);
    expect(screen.getByLabelText("Go back")).toBeTruthy();
    expect(screen.queryByTestId("water")).toBeNull();
    expect([reports.length, (reports[0] as Error).message]).toEqual([1, "frame: part 3 has no part_geo row"]);
  });
});
