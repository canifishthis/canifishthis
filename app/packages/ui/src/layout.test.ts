/**
 * T45 — the layout class: one answer to "how much room is there", from the window's width and the breakpoint tokens.
 * The hook itself is mounted in layout.render.test.tsx.
 */
import { describe, expect, it } from "vitest";
import { LAYOUT_BREAKPOINTS, layoutClassFor, lowWindow, twoSides } from "./index";

describe("layoutClassFor (T45)", () => {
  it("phone below the tablet breakpoint, tablet below the desktop one, desktop from it", () => {
    expect([320, 390, 844, 899, 900, 1024, 1279, 1280, 1440, 2560].map((w) => `${w} ${layoutClassFor(w)}`)).toEqual([
      "320 phone", "390 phone", "844 phone", "899 phone", "900 tablet", "1024 tablet", "1279 tablet",
      "1280 desktop", "1440 desktop", "2560 desktop",
    ]);
  });

  it("the breakpoints are the tokens (900 and 1280, the ticket's)", () => {
    expect(LAYOUT_BREAKPOINTS).toEqual({ tablet: 900, desktop: 1280 });
  });

  it("no width (not measured yet, a test with no provider) is a phone: the design, never a guess at a wide screen", () => {
    expect([null, undefined, 0, Number.NaN].map((w) => layoutClassFor(w))).toEqual(["phone", "phone", "phone", "phone"]);
  });

  it("(T1687) a phone browser held sideways is a low window; an upright one and one not measured yet are not", () => {
    expect([360, 390, 430, 479, 480, 568, 0].map(lowWindow)).toEqual([true, true, true, true, false, false, false]);
  });

  it("(T2024) two sides from 900 wide, and from 640 where the window is wider than tall; not again inside a pane, nor in a window not measured", () => {
    expect([[900, 1400], [1024, 500], [820, 500], [740, 360], [640, 639], [639, 360], [640, 640], [820, 1180], [390, 844], [820, 0]].map(([w, h]) => twoSides(w!, h!)))
      .toEqual(["wide", "wide", "sideways", "sideways", "sideways", null, null, null, null, null]);
    expect(twoSides(846, 625, true)).toBe(null);
  });
});
