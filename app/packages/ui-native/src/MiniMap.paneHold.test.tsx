/**
 * (T1569, owner 2026-12-14 on rc.3: "when clicking on stelream to open conditions it is super slow") A HELD PANE WAITS ONLY FOR
 * A MAP ON ITS FIRST SCREEN. The Conditions view's route map sits under the reading and the chart; the held pane waited for its
 * first full draw (emulator, Chehalis River: panel whole at ~450 ms, pane shown at ~1.3-1.6 s). A map laid out below the window
 * lets the pane go; one in view still holds it until it draws (T508). (T1569 review) Where it is is asked only once every other
 * part of the pane is in: a placeholder above it that shrinks later would bring it into view on a pane already shown.
 *
 * MUTATION PINS: a MiniMap that ignores where it was laid out (the hold kept for every map) fails the first test; a hold that
 * asks a map where it is before the rest of the pane is in (the measure at first layout) fails the second.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { Dimensions, Text } from "react-native";
import type { MapProps } from "@app/map";
import { LIGHT } from "./theme";
import { PaneReadyContext, usePaneHold, usePaneReady } from "./shell/paneReveal";

let drawn: (() => void) | undefined;
vi.mock("@app/map", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Map: (p: MapProps) => { drawn = p.onDrawn; return <div data-testid="mini-map" />; },
}));
const { MiniMap } = await import("./MiniMap");

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); drawn = undefined; });

const WIN = { width: 412, height: 915, scale: 1, fontScale: 1 };
/** where the held pane lays the map out: its top in the window (px), changed by a test; the window a phone's */
let top = 0;
function placed() {
  vi.spyOn(Dimensions, "get").mockReturnValue(WIN);
  // react-native-web says `onLayout` through a ResizeObserver, which jsdom lacks: one that reports each box once, at once
  vi.stubGlobal("ResizeObserver", class {
    constructor(private cb: (e: { target: Element }[]) => void) {}
    observe(target: Element) { queueMicrotask(() => this.cb([{ target }])); }
    unobserve() {}
    disconnect() {}
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => ({ top, left: 0, width: 360, height: 190, x: 0, y: top, right: 360, bottom: top + 190, toJSON: () => ({}) }) as DOMRect);
}
/** the rest of the pane (the panel's own word: its reading and chart) */
function Rest({ ready }: { ready: boolean }) { usePaneReady(ready); return null; }
function Host({ open, ready, map = true }: { open: boolean; ready: boolean; map?: boolean }) {
  const pane = usePaneHold(open, true);
  return (
    <>
      <Text testID="state">{pane.holding ? "held" : "shown"}</Text>
      {open && <PaneReadyContext.Provider value={pane.hold}>
        <Rest ready={ready} />
        {map && <MiniMap at={{ atlas: "a", basemap: "b" }} palette={LIGHT} theme="light" camera={{ lon: -121.9, lat: 49.3, zoom: 10 }} />}
      </PaneReadyContext.Provider>}
    </>
  );
}
const state = () => screen.getByTestId("state").textContent;
const settle = async () => { for (let i = 0; i < 4; i++) await act(async () => { await new Promise((r) => setTimeout(r, 5)); }); };
const open = async () => { const r = render(<Host open={false} ready={false} />); r.rerender(<Host open ready={false} />); await settle(); return r; };

describe("(T1569) a held pane waits only for a map on its first screen", () => {
  it("a map below the window lets the pane go once the rest is in, before the map draws", async () => {
    placed(); top = WIN.height + 40;
    const r = await open();
    expect(state()).toBe("held");                    // the reading and chart still coming: held, whatever the map
    r.rerender(<Host open ready />);
    await settle();
    expect(state()).toBe("shown");
  });

  it("a map laid out below, then moved into view before the rest is in (a placeholder above shrank), still holds the pane", async () => {
    placed(); top = WIN.height + 40;
    const r = await open();
    top = 300;                                       // the page above it settled shorter: the map is on the first screen now
    r.rerender(<Host open ready />);
    await settle();
    expect(state()).toBe("held");
    act(() => { drawn?.(); });
    await settle();
    expect(state()).toBe("shown");
  });

  it("the map mounted in the very commit the rest says it is in (the route map comes with the panel's answer): still let go", async () => {
    placed(); top = WIN.height + 40;
    const r = render(<Host open={false} ready={false} map={false} />);
    r.rerender(<Host open ready={false} map={false} />);
    await settle();
    expect(state()).toBe("held");
    r.rerender(<Host open ready map />);
    await settle();
    expect(state()).toBe("shown");
  });

  it("a map in view still holds the pane until it has drawn (T508)", async () => {
    placed(); top = 300;
    const r = await open();
    r.rerender(<Host open ready />);
    await settle();
    expect(state()).toBe("held");
    act(() => { drawn?.(); });
    await settle();
    expect(state()).toBe("shown");
  });
});
