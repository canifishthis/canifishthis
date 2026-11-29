/**
 * (T814) The coho loader as the web renders it (vitest resolves `.web.tsx` first), and what both halves share
 * (`./coho`): (T1271 i) one still picture in the palette's coho colours, no animation, the ground behind it, and every
 * theme with a still and a sheet.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { CohoLoader } from "./CohoLoader";
import { LoadingState } from "./LoadingState";
import { COHO } from "./coho.generated";
import { COHO_STILL } from "./cohoStill";
import { COHO_GROUND_PAD, cohoHeight, cohoSheet } from "./coho";
import { DARK, LIGHT, THEMES } from "./theme";

declare const setReduceMotion: (on: boolean) => void;

afterEach(() => { cleanup(); setReduceMotion(false); });

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};
const by = (c: HTMLElement, id: string) => c.querySelector<HTMLElement>(`[data-testid='${id}']`)!;

describe("<CohoLoader> web (T814)", () => {
  it("announces itself as a progress indicator with the screen's words", () => {
    const { getByLabelText } = render(<CohoLoader palette={LIGHT} label="Loading rivers" />);
    expect(getByLabelText("Loading rivers").getAttribute("role")).toBe("progressbar");
  });

  it("is its width wide and the frame's aspect tall, drawing one picture of that size", () => {
    const { container } = render(<CohoLoader palette={LIGHT} width={192} />);
    const box = container.querySelector<HTMLElement>("[role='progressbar']")!;
    const img = by(container, "coho-sheet");
    expect([box.style.width, box.style.height, img.style.width, img.style.height])
      .toEqual(["192px", `${cohoHeight(192)}px`, "192px", `${cohoHeight(192)}px`]);
    expect(cohoHeight(192) / 192).toBe(COHO_STILL.frame.height / COHO_STILL.frame.width);
  });

  it("(T1271 i, owner 2026-11-28: \"Drop the file\") is a still: no keyframes, no sprite sheet, no animation on any element", () => {
    const { container } = render(<CohoLoader palette={LIGHT} />);
    expect([by(container, "coho-rows"), by(container, "coho-cols"), document.getElementById("coho-loader-keyframes")]).toEqual([null, null, null]);
    expect([...container.querySelectorAll<HTMLElement>("*")].filter((e) => e.style.animation !== "")).toEqual([]);
  });

  it("(T1271 i) draws the web's own still (frame 0, ~10 KB), never the phones' 1.5 MB sheet, in each theme's colours", () => {
    for (const [p, t] of [[LIGHT, "light"], [DARK, "dark"]] as const) {
      const { container } = render(<CohoLoader palette={p} />);
      const src = by(container, "coho-sheet").querySelector("img")!.getAttribute("src");
      expect([src, src === String(COHO.sheets[t])]).toEqual([String(COHO_STILL.stills[t]), false]);
      cleanup();
    }
    // its own frame (2 px per CSS px), at the phones' aspect, so `cohoHeight` holds for both
    expect(COHO_STILL.frame.width * COHO.frame.height).toBe(COHO.frame.width * COHO_STILL.frame.height);
    expect(Object.keys(COHO_STILL.stills).sort()).toEqual(Object.keys(THEMES).sort());
  });

  it("draws its ground a little past the frame, in the palette's coho ground", () => {
    for (const p of [LIGHT, DARK]) {
      const { container } = render(<CohoLoader palette={p} />);
      const g = by(container, "coho-ground");
      expect([g.style.backgroundColor, g.style.inset]).toEqual([rgb(p.coho.ground), `-${COHO_GROUND_PAD}px`]);
      cleanup();
    }
  });

  it("every theme has the sheet printed in its own coho ink and red; a palette no theme wears has none", () => {
    for (const p of Object.values(THEMES)) expect(cohoSheet(p)).toBeTruthy();
    const keys = Object.keys(COHO.sheets).sort();
    expect(keys).toEqual(Object.keys(THEMES).sort());
    expect(() => cohoSheet({ ...LIGHT, coho: { ...LIGHT.coho, red: LIGHT.ink } })).toThrow(/no coho sheet/);
  });

  it("LoadingState draws it when asked (coho), its held place the coho's size; the circling fish otherwise", () => {
    const coho = render(<LoadingState palette={LIGHT} size={192} coho shown />);
    expect([!!by(coho.container, "coho-sheet"), !!coho.container.querySelector("[data-testid='fish-sprite']")]).toEqual([true, false]);
    cleanup();
    const held = render(<LoadingState palette={LIGHT} size={192} coho shown={false} />);
    expect([by(held.container, "loading-held").style.width, by(held.container, "loading-held").style.height])
      .toEqual(["192px", `${cohoHeight(192)}px`]);
    cleanup();
    const fish = render(<LoadingState palette={LIGHT} size={96} shown />);
    expect([!!fish.container.querySelector("[data-testid='coho-sheet']"), !!by(fish.container, "fish-sprite")]).toEqual([false, true]);
  });
});
