/**
 * (T1418) THE SCALE BAR'S BOX at the OS text sizes: at the default size the box is exactly the ruler's length (as before the
 * largest-text pass: the card does not widen at any zoom); past it the box grows to its label, so "5 km" is whole.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { PixelRatio } from "react-native";
import { mapChrome, scaleAt } from "../chrome";
import { metricScale } from "./scale";
import { ScaleBar } from "./ScaleBar";

const furniture = mapChrome("light");
const boxWidth = (zoom: number, fontScale: number): { box: number; ruler: number; label: string } => {
  vi.spyOn(PixelRatio, "getFontScale").mockReturnValue(fontScale);
  const at = { lat: 49.2, zoom };
  const { container } = render(<ScaleBar at={at} insetTop={62} furniture={furniture} />);
  const el = container.querySelector('[aria-label="scale"]') as HTMLElement;
  const m = metricScale(at.lat, at.zoom, 92);
  const out = { box: parseFloat(el.style.width), ruler: Math.round(m.width), label: m.label };
  cleanup();
  return out;
};

afterEach(() => { vi.restoreAllMocks(); cleanup(); });

describe("(T1418) the scale bar's box", () => {
  it("at the default text size is the ruler's length at every zoom (no widening)", () => {
    for (let z = 3; z <= 17; z += 0.5) {
      const w = boxWidth(z, 1);
      expect(w.box, `zoom ${z}: ${w.label}`).toBe(w.ruler);
    }
  });
  it("at a text size below the default is still the ruler", () => {
    const w = boxWidth(10, 0.85);
    expect(w.box).toBe(w.ruler);
  });
  it("past the default it grows to hold the label, never under the ruler", () => {
    const seen: string[] = [];
    for (let z = 3; z <= 17; z += 0.5) {
      const w = boxWidth(z, 2);
      expect(w.box, `zoom ${z}: ${w.label}`).toBeGreaterThanOrEqual(w.ruler);
      expect(w.box, `zoom ${z}: ${w.label}`).toBeGreaterThanOrEqual([...w.label].length * 7 * 2);
      seen.push(w.label);
    }
    expect(seen.some((l) => l.length <= 5)).toBe(true);
  });
});

describe("(T1464 pick C) the scale stands at the top under the day chip, no box", () => {
  it("at the bar's foot + 60, on the grid's left edge, with no card behind the ruler (T1400's card is gone)", () => {
    const { container } = render(<ScaleBar at={{ lat: 49.2, zoom: 9 }} insetTop={62} furniture={furniture} />);
    const el = container.querySelector('[aria-label="scale"]') as HTMLElement;
    expect([el.style.left, el.style.top, el.style.bottom]).toEqual([`${scaleAt(62).left}px`, `${62 + 60}px`, ""]);
    expect(el.children).toHaveLength(2);                               // the label and the ruler: nothing under them
    expect(el.innerHTML).not.toContain("background-color");
  });
});
