/**
 * THE HORIZON CONTROL (`HorizonPicker`): Now · Forecast ▾ · Change, one joined strip. T1189 (owner 2026-11-28) took it off the
 * Conditions map's corner (the foot's day tiles pick the day there); the panel header still draws it (`panel-horizons`). These
 * are the tests the map corner carried for it (MapScreen.test.tsx: T52, T367, the refinement pass), unchanged but for what they mount.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { horizonChips, type Horizon } from "@app/ui";
import { HORIZONS, horizonChipLabel, horizonDateChip, bcNow } from "@app/core";
import { HorizonPicker } from "./HorizonPicker";
import { LIGHT } from "./theme";

afterEach(cleanup);

const picker = (on: Horizon, onPick: (d: Horizon) => void = () => {}) =>
  render(<HorizonPicker palette={LIGHT} testID="map-horizons" chips={horizonChips(on)} onPick={onPick} />);

describe("<HorizonPicker>", () => {
  it("offers now and every forecast day, in core's words, ten days included — and Change last (T52)", () => {
    picker(0);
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
    picker(10);
    expect(screen.getByLabelText("Forecast 10 days ahead, showing")).toBeTruthy();
    expect(screen.getByLabelText("Conditions now")).toBeTruthy();
  });

  it("fills the chosen chip rather than only tinting its text", () => {
    // These sit over a moving map at 13px, and this control repaints the whole map — which
    // one is on has to be readable from the corner of an eye.
    picker(1);
    const chosen = screen.getByLabelText("Forecast 1 day ahead, showing");
    const other = screen.getByLabelText("Conditions now");
    const bg = (el: HTMLElement) => getComputedStyle(el.firstElementChild as Element).backgroundColor;
    expect(bg(chosen)).not.toBe(bg(other));
  });

  it("(refinement pass) is ONE joined strip — one card, hairline dividers — each segment a 44 × 44 press", () => {
    picker(3);
    const segs = [...screen.getByTestId("map-horizons").children] as HTMLElement[];
    expect(segs.map((s) => [s.getAttribute("aria-label"), s.getAttribute("data-hitslop"),
                            (s.firstElementChild as HTMLElement).style.borderLeftWidth || "0px"]))
      .toEqual([["Conditions now", "46 33 6 0 5 0", "0px"], [horizonChipLabel(3, true), "46 33 6 0 5 0", "1px"],
                ["Expected change over the next 10 days", "46 33 6 0 5 0", "1px"]]);
  });

  it("hands back the day that was tapped, ten included", () => {
    const onPick = vi.fn();
    picker(0, onPick);
    fireEvent.click(screen.getByLabelText("Choose a forecast day"));
    fireEvent.click(screen.getByLabelText("Forecast 10 days ahead"));
    expect(onPick).toHaveBeenCalledWith(10);
    // (T367) the list stays open: the next day is one tap away
    fireEvent.click(screen.getByLabelText("Forecast 5 days ahead"));
    expect(onPick).toHaveBeenLastCalledWith(5);
  });
});
