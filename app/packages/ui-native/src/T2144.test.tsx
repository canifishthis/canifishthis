/** (T2144) Two rows only a phone has: "Text size" in Settings, and the way to save a satellite area on the Offline page. */
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { coverRoom, offlineVM, type ImageryRegion } from "@app/core";
import type { OfflineControls } from "@app/ui";
import { LIGHT } from "./theme";
import { OfflinePage } from "./menu/OfflinePage";
import { SettingsPage } from "./menu/SettingsPage";
import { overMap } from "./shell/useMapColouring";

const on = vi.hoisted(() => ({ surface: "app", opened: 0 }));
vi.mock("./surface", async (o) => ({ ...(await o<object>()), surface: () => on.surface }));
vi.mock("./menu/textSizeWay", () => ({ openTextSize: async () => { on.opened++; } }));
vi.mock("./corridors/PickSave", async () => await import("./corridors/PickSave.native"));
afterEach(cleanup);

// MUTATION: the row's button without its press; the row drawn on the website too, where the phone's text size does nothing
it("Text size: says whose setting it is and opens it; not on the website", () => {
  const page = () => render(<SettingsPage open onBack={() => {}} palette={LIGHT} theme="light" onTheme={() => {}} />);
  page();
  expect(screen.getByTestId("display-text-size").textContent).toMatch(/^Text sizeThe app uses the text size of your phone\. Change it in the phone’s settings\./);
  fireEvent.click(screen.getByTestId("display-text-size-open"));
  expect(on.opened).toBe(1);
  cleanup();
  on.surface = "web";
  page();
  expect(screen.queryByTestId("display-text-size")).toBeNull();
});

// MUTATION: the row not drawn, or drawn beside a kept area too
it("no satellite area saved: the Layers sheet's own row starts the pick; with one saved it is gone", () => {
  const pick = vi.fn();
  const page = (imagery: ImageryRegion[]) => (
    <OfflinePage palette={LIGHT} onPickWater={pick} c={{ resume() {}, mobileData: null, imagery() {}, charts() {},
      vm: offlineVM({ platform: "phone", regions: ["2"], regs: { bytes: 1, held: null }, map: { tiles: 1, basemap: 1 }, book: 1, storage: null, imagery }) } as unknown as OfflineControls} />
  );
  const { rerender } = render(page([]));
  fireEvent.click(screen.getByTestId("pick-save-row"));
  expect(pick).toHaveBeenCalledTimes(1);
  rerender(page([{ id: "a", name: "Mamquam River", bytes: 1_000_000, state: "kept" }]));
  expect(screen.queryByTestId("pick-save-row")).toBeNull();
});

// MUTATION: the bar's or the foot's px left out (the lake then stops under the search bar, and the foot still says "No stocked lakes")
it("Show the nearest frames the lake clear of the search bar and the foot", () => {
  expect(coverRoom(overMap({ top: 56, bottom: 90, width: 320, height: 600 }), 600, 38)).toEqual({ top: 94, right: 38, bottom: 128, left: 38 });
  expect(overMap({ top: 0, bottom: 0, width: 0, height: 0 })).toBeUndefined();
});
