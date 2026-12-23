/**
 * The chrome over the map: the top-left corner (the Map tab's day strip) and the rail.
 *
 * (T1189, owner 2026-11-28) The Conditions map's Now | Forecast | Change chips are GONE from this corner: the day is picked on the
 * foot's tiles (`shell/ForecastRow`). The control itself (`HorizonPicker`, still the panel header's) keeps its tests in
 * HorizonPicker.test.tsx; the one shared day state is pinned in HorizonShared.test.tsx.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LIGHT } from "./theme";

/*
 * THE RENDERER IS NOT UNDER TEST HERE. MapLibre needs a WebGL context, which jsdom does not
 * have, and this file is about the control in the map's top-left corner: which one is
 * offered, which is chosen, and what it reports. Stubbing the map is the difference between
 * testing that control and testing nothing.
 */
const mapProps: { last: Record<string, unknown> | null } = { last: null };
vi.mock("@app/map", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  Map: (p: Record<string, unknown>) => { mapProps.last = p; return null; },
}));

const { MapScreen } = await import("./MapScreen");
const { RAIL_BELOW } = await import("./MapRail");

afterEach(cleanup);

const BASE = {
  at: { atlas: "a", basemap: "b" } as never,
  palette: LIGHT, theme: "light", view: "plain",
  camera: { lon: -122, lat: 49, zoom: 8 } as never,
};

describe("<MapScreen> corner", () => {
  it("shows nothing in the corner when there are no horizons", () => {
    render(<MapScreen {...BASE} />);
    expect(screen.queryByText("Now")).toBeNull();
    // No date control: it existed for seasonal regulations, which are not integrated.
    expect(screen.queryByLabelText("Change the date")).toBeNull();
  });

  it("(T1189) draws no Now | Forecast | Change chips: the day is picked on the foot's tiles", () => {
    render(<MapScreen {...BASE} />);
    expect([screen.queryByTestId("map-horizons"), screen.queryByText("Now"), screen.queryByText("Change"),
            screen.queryByLabelText("Choose a forecast day")]).toEqual([null, null, null, null]);
    expect(screen.getByTestId("map-corner").children).toHaveLength(0);
  });

  it("(T48) the corner sits under the app's bar: its top is the bar's bottom edge plus 8; no menu, no way-back pill", () => {
    const { rerender } = render(<MapScreen {...BASE} />);
    const bare = screen.getByTestId("map-corner").style.top;
    rerender(<MapScreen {...BASE} insetTop={76} />);
    expect([bare, screen.getByTestId("map-corner").style.top, mapProps.last!.insetTop,
            screen.queryByTestId("menu-button"), screen.queryByRole("button", { name: "Back to search" })])
      .toEqual(["8px", "84px", 76, null, null]);
  });

  it("offers no layers button when the caller gives no handler", () => {
    // The Conditions tab overrides every choice that sheet would offer, so the button
    // would open a sheet whose answers the tab ignores.
    render(<MapScreen {...BASE} />);
    expect(screen.queryByText("Layers")).toBeNull();
    expect(screen.queryByRole("button", { name: "Choose layers" })).toBeNull();
  });
});

describe("<MapScreen> My location", () => {
  it("(T1681) hands the map the word of the last centre carried out, so a new map does not repeat it", () => {
    const centred = { current: 3 }, release = () => {}, fix = { lat: 49, lon: -122 };
    render(<MapScreen {...BASE} me={{ on: true, fix, following: true, centre: 3, centred, zoom: null, release } as never} />);
    expect(mapProps.last!.me).toEqual({ on: true, fix, following: true, centre: 3, centred, zoom: null, onRelease: release });
    expect((mapProps.last!.me as { centred: object }).centred).toBe(centred);
  });
});

describe("<MapScreen> rail (owner 2026-10-21, Fish Washington style; T48: Layers ALONE — Spots is a tab again)", () => {
  const rail = () => {
    const bar = screen.queryByRole("toolbar", { name: "Map tools" });
    return bar ? [...bar.querySelectorAll("[role=button]")].map((b) => b.getAttribute("aria-label")).join(" · ")
      : "no rail";
  };
  it("Layers, said aloud; no layers handler: no rail; it starts RAIL_BELOW under the bar", () => {
    const { rerender } = render(<MapScreen {...BASE} onLayers={() => {}} insetTop={76} />);
    const layers = rail();
    // (T213) the rail's column (Layers, and the Map tab's switch under it) is what is placed
    const top = (screen.getByTestId("map-rail-column") as HTMLElement).style.top;
    rerender(<MapScreen {...BASE} />);
    expect([layers, top, rail()]).toEqual(["Choose layers", `${76 + RAIL_BELOW}px`, "no rail"]);
  });

  it("(T1189) the rail holds the tools only: the Trout / Salmon switch is the floating line's, never a rail child", () => {
    render(<MapScreen {...BASE} onLayers={() => {}} />);
    const col = screen.getByTestId("map-rail-column");
    expect([...col.children].map((c) => c.getAttribute("role") ?? c.getAttribute("data-testid"))).toEqual(["toolbar"]);
  });

  it("the button opens the Layers sheet", () => {
    const layers = vi.fn();
    render(<MapScreen {...BASE} onLayers={layers} />);
    fireEvent.click(screen.getByRole("button", { name: "Choose layers" }));
    expect(layers.mock.calls.length).toBe(1);
  });

  it("the long press reaches the map as given, and only when given", () => {
    const held = vi.fn();
    const { rerender } = render(<MapScreen {...BASE} onLongPress={held} />);
    const given = mapProps.last!.onLongPress;
    rerender(<MapScreen {...BASE} />);
    expect([given === held, mapProps.last!.onLongPress]).toEqual([true, undefined]);
  });
});

describe("<MapScreen> the screen's own corner button (T1464)", () => {
  it("is handed to the map so the credit words end before it; absent otherwise", () => {
    render(<MapScreen {...BASE} cornerButton />);
    expect(mapProps.last!.cornerButton).toBe(true);
    cleanup();
    render(<MapScreen {...BASE} />);
    expect(mapProps.last!.cornerButton).toBeUndefined();
  });
});

describe("<MapScreen> the credits card's way back (T723, T729 follow-up)", () => {
  it("hands the map the app's ModalBack, so the iOS edge swipe is the open credits card's one back", async () => {
    const { ModalBack } = await import("./ModalBack");
    render(<MapScreen {...BASE} />);
    expect(mapProps.last!.modalBack).toBe(ModalBack);
  });
});
