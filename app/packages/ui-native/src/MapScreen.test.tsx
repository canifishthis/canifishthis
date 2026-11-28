/**
 * The chrome over the map: the forecast HORIZONS in the top-left corner, on the Conditions tab.
 *
 * OWNER 2026-10-20: "the condition 1 3 5 day forecast is gone in condition map?" + "also add
 * 10 day to it". P16 had removed the corner control as a second copy of the panel header's.
 * It is back, and the owner's rule is pinned instead of "exactly one": the map has its
 * control on the Conditions map, the panel has its own in its header, and BOTH draw
 * `horizonChips` from @app/ui (core's HORIZONS and words) and set ONE horizon state — so
 * they can never disagree. The shared state is pinned in HorizonShared.test.tsx.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { horizonChips, type Horizon } from "@app/ui";
import { HORIZONS, horizonChipLabel, horizonDateChip, bcNow } from "@app/core";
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

const horizons = (on: Horizon, onPick: (d: Horizon) => void = () => {}) =>
  ({ chips: horizonChips(on), onPick });

describe("<MapScreen> corner", () => {
  it("shows nothing in the corner when there are no horizons", () => {
    render(<MapScreen {...BASE} />);
    expect(screen.queryByText("Now")).toBeNull();
    // No date control: it existed for seasonal regulations, which are not integrated.
    expect(screen.queryByLabelText("Change the date")).toBeNull();
  });

  it("offers now and every forecast day, in core's words, ten days included — and Change last (T52)", () => {
    render(<MapScreen {...BASE} horizons={horizons(0)} />);
    // (T367) Now · Forecast ▾ · Change; the drop-down holds each forecast day by its date, every day the publisher forecasts
    const strip = () => [...screen.getByTestId("map-horizons").children].map((e) => e.getAttribute("aria-label"));
    expect(strip()).toEqual(["Conditions now, showing", "Choose a forecast day", "Expected change over the next 10 days"]);
    expect(screen.getByText("Forecast")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Choose a forecast day"));
    expect(screen.getByLabelText("Choose a forecast day").getAttribute("aria-expanded")).toBe("true");
    const days = HORIZONS.filter((d) => typeof d === "number" && d > 0);
    expect([...screen.getByTestId("map-horizons-list").children].map((e) => [e.textContent, e.getAttribute("aria-label")]))
      .toEqual(days.map((d) => [horizonDateChip(d, bcNow()), horizonChipLabel(d, false)]));
  });

  it("reports which horizon is showing to a screen reader, not only in colour", () => {
    render(<MapScreen {...BASE} horizons={horizons(10)} />);
    expect(screen.getByLabelText("Forecast 10 days ahead, showing")).toBeTruthy();
    expect(screen.getByLabelText("Conditions now")).toBeTruthy();
  });

  it("fills the chosen chip rather than only tinting its text", () => {
    // These sit over a moving map at 13px, and this control repaints the whole map — which
    // one is on has to be readable from the corner of an eye.
    render(<MapScreen {...BASE} horizons={horizons(1)} />);
    const chosen = screen.getByLabelText("Forecast 1 day ahead, showing");
    const other = screen.getByLabelText("Conditions now");
    const bg = (el: HTMLElement) =>
      getComputedStyle(el.firstElementChild as Element).backgroundColor;
    expect(bg(chosen)).not.toBe(bg(other));
  });

  it("(refinement pass) is ONE joined strip — one card, hairline dividers — each segment a 44 × 44 press", () => {
    render(<MapScreen {...BASE} horizons={horizons(3)} />);
    const strip = screen.getByTestId("map-horizons");
    const segs = [...strip.children] as HTMLElement[];
    expect(segs.map((s) => [s.getAttribute("aria-label"), s.getAttribute("data-hitslop"),
                            (s.firstElementChild as HTMLElement).style.borderLeftWidth || "0px"]))
      .toEqual([["Conditions now", "46 33 6 0 5 0", "0px"], [horizonChipLabel(3, true), "46 33 6 0 5 0", "1px"],
                ["Expected change over the next 10 days", "46 33 6 0 5 0", "1px"]]);
  });

  it("hands back the day that was tapped, ten included", () => {
    const onPick = vi.fn();
    render(<MapScreen {...BASE} horizons={horizons(0, onPick)} />);
    fireEvent.click(screen.getByLabelText("Choose a forecast day"));
    fireEvent.click(screen.getByLabelText("Forecast 10 days ahead"));
    expect(onPick).toHaveBeenCalledWith(10);
    // (T367) the list stays open: the next day is one tap away
    fireEvent.click(screen.getByLabelText("Forecast 5 days ahead"));
    expect(onPick).toHaveBeenLastCalledWith(5);
  });

  it("(T48) the corner sits under the app's bar: its top is the bar's bottom edge plus 8; no menu, no way-back pill", () => {
    const { rerender } = render(<MapScreen {...BASE} horizons={horizons(0)} />);
    const bare = screen.getByTestId("map-corner").style.top;
    rerender(<MapScreen {...BASE} horizons={horizons(0)} insetTop={76} />);
    expect([bare, screen.getByTestId("map-corner").style.top, mapProps.last!.insetTop,
            screen.queryByTestId("menu-button"), screen.queryByRole("button", { name: "Back to search" })])
      .toEqual(["8px", "84px", 76, null, null]);
  });

  it("offers no layers button when the caller gives no handler", () => {
    // The Conditions tab overrides every choice that sheet would offer, so the button
    // would open a sheet whose answers the tab ignores.
    render(<MapScreen {...BASE} horizons={horizons(0)} />);
    expect(screen.queryByText("Layers")).toBeNull();
    expect(screen.queryByRole("button", { name: "Choose layers" })).toBeNull();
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

describe("<MapScreen> the credits card's way back (T723, T729 follow-up)", () => {
  it("hands the map the app's ModalBack, so the iOS edge swipe is the open credits card's one back", async () => {
    const { ModalBack } = await import("./ModalBack");
    render(<MapScreen {...BASE} />);
    expect(mapProps.last!.modalBack).toBe(ModalBack);
  });
});
