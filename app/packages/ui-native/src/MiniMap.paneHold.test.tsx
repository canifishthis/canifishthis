/**
 * (T1569, owner 2026-12-14 on rc.3: "when clicking on stelream to open conditions it is super slow") A HELD PANE WAITS ONLY FOR
 * A MAP ON ITS FIRST SCREEN. The Conditions view's route map sits under the reading and the chart; the held pane waited for its
 * first full draw (emulator, Chehalis River: panel whole at ~450 ms, pane shown at ~1.3-1.6 s). A map laid out below the window
 * lets the pane go; one in view still holds it until it draws (T508).
 *
 * MUTATION PIN: a MiniMap that ignores where it was laid out (the hold kept for every map) fails the first test.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { Dimensions, Text } from "react-native";
import type { MapProps } from "@app/map";
import { LIGHT } from "./theme";
import { PaneReadyContext, usePaneHold } from "./shell/paneReveal";

let drawn: (() => void) | undefined;
vi.mock("@app/map", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Map: (p: MapProps) => { drawn = p.onDrawn; return <div data-testid="mini-map" />; },
}));
const { MiniMap } = await import("./MiniMap");

afterEach(() => { cleanup(); vi.restoreAllMocks(); drawn = undefined; });

const WIN = { width: 412, height: 915, scale: 1, fontScale: 1 };
/** where the held pane laid the map out: its top in the window (px), its height; the window a phone's */
function placedAt(top: number) {
  vi.spyOn(Dimensions, "get").mockReturnValue(WIN);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => ({ top, left: 0, width: 360, height: 190, x: 0, y: top, right: 360, bottom: top + 190, toJSON: () => ({}) }) as DOMRect);
}
function Host({ open }: { open: boolean }) {
  const pane = usePaneHold(open, true);
  return (
    <>
      <Text testID="state">{pane.holding ? "held" : "shown"}</Text>
      {open && <PaneReadyContext.Provider value={pane.hold}>
        <MiniMap at={{ atlas: "a", basemap: "b" }} palette={LIGHT} theme="light" camera={{ lon: -121.9, lat: 49.3, zoom: 10 }} />
      </PaneReadyContext.Provider>}
    </>
  );
}
const state = () => screen.getByTestId("state").textContent;
const settle = async () => { for (let i = 0; i < 4; i++) await act(async () => { await new Promise((r) => setTimeout(r, 5)); }); };

describe("(T1569) a held pane waits only for a map on its first screen", () => {
  it("a map laid out below the window lets the pane go before it draws", async () => {
    placedAt(WIN.height + 40);
    const r = render(<Host open={false} />);
    r.rerender(<Host open />);
    await settle();
    expect(state()).toBe("shown");
  });

  it("a map in view still holds the pane until it has drawn (T508)", async () => {
    placedAt(300);
    const r = render(<Host open={false} />);
    r.rerender(<Host open />);
    await settle();
    expect(state()).toBe("held");
    act(() => { drawn?.(); });
    await settle();
    expect(state()).toBe("shown");
  });
});
